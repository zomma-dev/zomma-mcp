import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { execFileSync, spawnSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import test from "node:test"

test("project setup preserves an existing guide and never copies the key", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "zomma-demo-"))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  const key = "private-configuration-marker"
  const env = {
    ...process.env,
    ZOMMA_API_KEY: key,
    ZOMMA_API_URL: "https://example.test/api/v1",
    PORTAL_ID: "portal_one",
  }
  const run = (...args) =>
    execFileSync(process.execPath, [resolve("cli.mjs"), ...args], { env, cwd, encoding: "utf8" })
  const read = (file) => readFile(join(cwd, file), "utf8")
  await writeFile(join(cwd, "AGENTS.md"), "Project instructions")
  const first = run("init", "codex")
  assert.ok(!first.includes(key))
  assert.equal(await read("AGENTS.md"), "Project instructions")
  assert.ok(
    (await read(".agents/skills/zomma/SKILL.md")).includes("https://docs.zommalabs.com/agent-quickstart.md"),
  )
  const sandbox = await read(".codex/config.toml")
  assert.ok(sandbox.includes("https://docs.zommalabs.com/api/v1/mcp"))
  assert.ok(!sandbox.includes("ZOMMA_API_KEY") && !sandbox.includes(key))
  run("init", "codex", "--workspace")
  assert.equal(await read(".codex/config.toml"), sandbox)
  run("init", "claude", "--workspace")
  const saved = await read(".mcp.json")
  assert.ok(!saved.includes(key))
  const { zomma } = JSON.parse(saved).mcpServers
  assert.equal(zomma.url, "https://example.test/api/v1/portals/portal_one/mcp")
  assert.equal(zomma.headers.Authorization, "Bearer " + "$" + "{ZOMMA_API_KEY}")
  assert.match(run("demo", "PO-419"), /0 outstanding/)
})

test("order scripts keep private IDs out of demos and never fall back when workspace setup is incomplete", () => {
  const secret = "private-configuration-marker"
  for (const script of ["order.mjs", "order-mcp.mjs", "order-mcp.mts", "order.py", "order_mcp.py"]) {
    const run = (...args) =>
      spawnSync(script.endsWith(".py") ? "python3" : process.execPath, [join("examples", script), ...args], {
        encoding: "utf8",
        env: { PATH: process.env.PATH, ZOMMA_API_KEY: secret },
      })
    const unconfigured = run("PO-417", "--workspace")
    const privateOrder = run("internal-number")
    for (const check of [unconfigured, privateOrder]) {
      assert.equal(check.status, 1, script + " " + check.stderr)
      assert.equal(check.stdout, "")
      assert.ok(!check.stderr.includes(secret))
      assert.ok(!check.stderr.includes("internal-number"))
    }
    assert.match(unconfigured.stderr, /https:\/\/docs\.zommalabs\.com\/authentication/)
    assert.ok(privateOrder.stderr.includes("PO-417"))
  }
})
