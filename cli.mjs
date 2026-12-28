#!/usr/bin/env node
import { randomUUID } from "node:crypto"
import { lstat, mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { pathToFileURL } from "node:url"
import { realpathSync } from "node:fs"
import { setup } from "./setup.mjs"
import { mcp } from "./mcp.mjs"
import { sandbox, SANDBOX_URL, verifyBase, zomma } from "./zomma.mjs"
import { start } from "./sandbox/http.mjs"
import { portalId } from "./sandbox/index.mjs"

const help = `Zomma · https://docs.zommalabs.com
  zomma setup [--url URL | --portal ID | --app NAME --device ID]
                               Sign in and create or reuse a workspace, key and connection
    --allow-ask                Allow one portal to take free-form requests
    --action NAME@VERSION      Pin an available action (repeatable)
    --output .env.zomma        Write a new ignored app file. The personal key stays outside the project
    --name NAME --context TEXT Describe the account and outcome. Never include credentials
    --org ID --enable-api      Choose a workspace. Enabling API access affects its entire team
    --wait                     Wait for approval, or rerun after opening the printed link
    --new                      Connect a second account at the same URL
    --source NAME              Tell Zomma which public project sent you
  zomma demo [PO-417]          Check REST and MCP on a local fictional order
  zomma serve                  Serve the same fixture on 127.0.0.1:8787
  zomma init codex|claude [--workspace]
                               Add project instructions, skill and MCP configuration
  zomma portals                List workspace connections (personal key)
  zomma actions                Inspect the selected portal's actions
  zomma run ACTION VERSION     Read a JSON input object on stdin and submit one job
  zomma ask                    Read a nonsecret instruction on stdin and submit one job
  zomma task TASK_ID           Read a receipt and result

Workspace calls use ZOMMA_API_URL and ZOMMA_API_KEY. Set PORTAL_ID for one connection.
For run and ask, save a ZOMMA_REQUEST_ID before sending. No keys on the command line.
Sign-in names the coding agent that ran setup. DO_NOT_TRACK=1 leaves out both it and --source.`

async function demo(order) {
  const fixture = await start()
  try {
    const account = sandbox(fixture.baseURL).portal(portalId)
    const requestId = randomUUID()
    const payload = { order_id: order }
    const receipt = await account.run("get_order", 1, payload, { requestId })
    const task = await account.wait(receipt)
    const agent = await mcp({ sandbox: true, baseURL: fixture.baseURL, portalId })
    const { tool } = (await agent.call("list_actions")).actions[0]
    const viaMCP = await agent.call(tool, { input: payload, request_id: requestId })
    const checked = await agent.call("get_task", { task_id: viaMCP.id })
    const { ordered, received, remaining } = task.result
    if (
      task.id !== checked.id ||
      task.result.order_id !== order ||
      task.state !== "succeeded" ||
      checked.state !== "succeeded" ||
      JSON.stringify(task.result) !== JSON.stringify(checked.result) ||
      remaining !== ordered - received ||
      task.result.receipts.reduce((n, r) => n + r.quantity, 0) !== received
    )
      throw new Error("The two order results did not reconcile.")
    console.log("Orchard Supply · local sandbox · " + order)
    console.log(`${ordered} ordered · ${received} received · ${remaining} outstanding`)
    console.log("Verified the receipt ledger over REST and MCP. No workspace key used.")
  } finally {
    await fixture.close()
  }
}

async function install(file, text) {
  const path = join(process.cwd(), file)
  let parent = process.cwd()
  for (const part of dirname(file).split("/")) {
    parent = join(parent, part)
    try {
      await mkdir(parent)
    } catch (error) {
      if (error.code !== "EEXIST") throw error
    }
    if (!(await lstat(parent)).isDirectory()) throw new Error("Expected a project directory at " + part)
  }
  try {
    await writeFile(path, text, { flag: "wx", mode: 0o600 })
    console.log("Created " + file)
  } catch (error) {
    if (error.code !== "EEXIST") throw error
    if ((await lstat(path)).isFile() && (await readFile(path, "utf8")) === text) {
      console.log("Already configured " + file)
      return
    }
    console.log("Kept " + file + ". Merge this snippet manually if needed:\n\n" + text)
  }
}

async function init(client, workspace) {
  const codex = client === "codex"
  const base = workspace ? verifyBase(process.env.ZOMMA_API_URL, false) : SANDBOX_URL
  const id = workspace && process.env.PORTAL_ID
  if (id && !/^[A-Za-z0-9_][A-Za-z0-9_.@-]*$/.test(id))
    throw new Error("Use the portal ID from the connection.")
  const url = base + (id ? "/portals/" + id : "") + "/mcp"
  const name = workspace ? "zomma" : "zomma-sandbox"
  const entry = workspace
    ? { type: "http", url, headers: { Authorization: "Bearer ${ZOMMA_API_KEY}" } }
    : { type: "http", url }
  const toml =
    "[mcp_servers." +
    name +
    "]\nurl = " +
    JSON.stringify(url) +
    "\n" +
    (workspace ? 'bearer_token_env_var = "ZOMMA_API_KEY"\n' : "")
  const read = (file) => readFile(new URL(file, import.meta.url), "utf8")
  await install(
    codex ? ".codex/config.toml" : ".mcp.json",
    codex ? toml : JSON.stringify({ mcpServers: { [name]: entry } }, null, 2) + "\n",
  )
  await install(
    codex ? ".agents/skills/zomma/SKILL.md" : ".claude/skills/zomma/SKILL.md",
    await read("./skills/zomma/SKILL.md"),
  )
  await install(codex ? "AGENTS.md" : "CLAUDE.md", await read("./AGENTS.md"))
  console.log(
    workspace
      ? "Provide ZOMMA_API_KEY in your client's environment. Restart the client and list tools."
      : "Restart the client, allow this project server and ask how many units are outstanding on PO-417.",
  )
}

async function stdin() {
  if (process.stdin.isTTY) throw new Error("Pass nonsecret input on stdin.")
  process.stdin.setEncoding("utf8")
  let value = ""
  for await (const chunk of process.stdin) value += chunk
  return value
}
async function main([command, ...args]) {
  if (!command || command === "--help" || command === "help") return console.log(help)
  if (command === "setup") return args.includes("--help") ? console.log(help) : setup(args)
  if (command === "demo" && args.length <= 1) return demo(args[0] ?? "PO-417")
  if (command === "serve" && !args.length) {
    const server = await start(8787)
    console.log("REST", server.baseURL, "\nMCP", server.baseURL + "/mcp")
    return
  }
  if (
    command === "init" &&
    ["codex", "claude"].includes(args[0]) &&
    (args.length === 1 || (args.length === 2 && args[1] === "--workspace"))
  )
    return init(args[0], args[1] === "--workspace")
  const print = (x) => console.log(JSON.stringify(x, null, 2))
  if (command === "portals" && !args.length) return print(await zomma().portals())
  if (!["run", "ask", "task", "actions"].includes(command)) throw new Error(help)
  if (!process.env.PORTAL_ID) throw new Error("Set PORTAL_ID for the connection.")
  const account = zomma().portal(process.env.PORTAL_ID)
  if (command === "actions" && !args.length) return print(await account.actions())
  if (command === "task" && args.length === 1) return print(await account.task(args[0]))
  const requestId = process.env.ZOMMA_REQUEST_ID
  if (!requestId)
    throw new Error("Save ZOMMA_REQUEST_ID before submission. Reuse it only on an identical retry.")
  if (command === "run" && args.length === 2) {
    const input = JSON.parse(await stdin())
    if (!input || Array.isArray(input) || typeof input !== "object")
      throw new Error("Use one JSON object for the action input.")
    return print(await account.run(args[0], Number(args[1]), input, { requestId }))
  }
  if (command === "ask" && !args.length)
    return print(await account.ask((await stdin()).trim(), { requestId }))
  throw new Error(help)
}
if (import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof SyntaxError ? "Invalid JSON on stdin." : error.message)
    process.exitCode = 1
  })
}
