import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtemp, mkdir, writeFile, readFile, rm, stat, symlink, unlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { codingAgent, setup } from "../setup.mjs"

const target = ["--url", "https://records.example.test/", "--allow-ask"]
const origin = "https://api.zomma.computer"
const portal = "portal_one"
const personal = "zpa_" + "a".repeat(32) + "." + "w".repeat(43)
const app = "zpp_" + "b".repeat(32) + "." + "s".repeat(43)
const id = (secret) => "pak_" + secret.slice(4, 36)
const expiry = () => new Date(Date.now() + 300_000).toISOString()
const login = {
  status: "approved",
  accessToken: "private-session",
  refreshToken: "private-refresh",
  accessTokenExpiresAt: expiry(),
  user: { orgId: "org_1" },
}
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: "pipe" })
}

async function fixture(t) {
  const original = process.cwd(),
    home = process.env.HOME
  // The machine running these tests may set either one.
  const settings = { AI_AGENT: process.env.AI_AGENT, DO_NOT_TRACK: process.env.DO_NOT_TRACK }
  for (const name in settings) delete process.env[name]
  const folder = await mkdtemp(join(tmpdir(), "zomma-signup-"))
  const project = join(folder, "project")
  await mkdir(project)
  await mkdir(join(folder, "home"))
  process.chdir(project)
  process.env.HOME = join(folder, "home")
  git("init", "--quiet")
  t.after(async () => {
    process.chdir(original)
    if (home) process.env.HOME = home
    else delete process.env.HOME
    for (const [name, value] of Object.entries(settings))
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    await rm(folder, { recursive: true, force: true })
  })
  const calls = [],
    output = []
  const server = {
    calls,
    output,
    orgs: [{ id: "org_1", name: "One", current: true }],
    enabled: true,
    portals: [],
    actions: [],
    state: "queued",
    keys: [],
    access: true,
    run: async (args = target) => {
      const previous = output.length
      await setup(args, (line) => output.push(line))
      assert.ok(output.length > previous)
      const printed = JSON.stringify(output)
      for (const secret of [
        app,
        personal,
        "private-session",
        "private-refresh",
        "private-device",
        "customer note",
      ])
        assert.equal(printed.includes(secret), false, "credential or private instruction in output")
      return output.at(-1)
    },
  }
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = new URL(url).pathname,
      auth = init.headers.Authorization,
      json = init.body && JSON.parse(init.body)
    calls.push({ path, json, init })
    assert.equal(new URL(url).origin, origin)
    assert.equal(init.redirect, "error")
    const response = (data, status = 200) => Response.json(data, { status })
    if (path === "/auth/device/start") {
      assert.equal(auth, undefined)
      return response({
        deviceCode: "private-device",
        userCode: "PUBLIC",
        verificationUri: "https://login.example.test/",
        verificationUriComplete: "https://login.example.test/?code=PUBLIC",
        expiresAt: expiry().slice(0, -1),
        intervalSeconds: 0.001,
      })
    }
    if (path === "/auth/device/exchange") {
      assert.equal(json.deviceCode, "private-device")
      if (server.pending) {
        server.pending = false
        return response({ status: "pending", intervalSeconds: 0.001 })
      }
      if (server.denied) return response({ detail: "Rejected private-device" }, 410)
      assert.equal(json.createDeveloperWorkspace, true)
      return response(login)
    }
    if (path.startsWith("/api/v1/")) {
      if (path.endsWith("/openapi.json")) {
        assert.equal(auth, "Bearer " + app)
        return response({ openapi: "3.1.0", paths: {} })
      }
      assert.equal(auth, "Bearer " + personal)
      if (path === "/api/v1/me" && server.revoked) return response({ detail: "Expired key " + personal }, 401)
      if (path === "/api/v1/me")
        return response({
          apiKeyId: id(personal),
          org: { id: "org_1" },
          user: { id: "user" },
          apiCredits: { remainingUsd: 50, grantedUsd: 50, exhausted: false },
        })
      if (path.endsWith("/portals") && !json) return response({ portals: server.portals })
      if (path.endsWith("/portals")) {
        if (server.lostConnect) {
          server.lostConnect = false
          throw new Error("transport lost")
        }
        return response({ id: portal }, 201)
      }
      if (path === "/api/v1/portals/" + portal)
        return response({
          id: portal,
          specialist_id: "spec",
          actions: server.actions,
          ...(server.state && {
            map: { state: server.state, id: "map" },
            eval: { state: "running", id: "eval" },
          }),
          login_setup_url: "https://account.example.test/login",
          context: "customer note",
        })
    }
    assert.equal(auth, "Bearer private-session")
    if (path === "/api/auth/orgs") return response({ orgs: server.orgs })
    if (path === "/api/personal-access" && init.method === "PATCH") {
      assert.equal(json.enabled, true)
      server.enabled = true
      return response({ enabled: true })
    }
    if (path === "/api/personal-access")
      return response({
        orgId: "org_1",
        userId: "user",
        enabled: server.enabled,
        canConfigure: server.access,
        keys: server.keys,
      })
    if (path === "/api/personal-access/keys") {
      const secret = json.portalGrant ? app : personal
      const row = { name: json.name, id: id(secret), userId: "user" }
      server.keys.push(row)
      if (server.lostKey) {
        server.lostKey = false
        throw new Error("lost reply")
      }
      return response({ ...row, secret, expiresAt: expiry() }, 201)
    }
    if (path === "/api/personal-access/keys/" + id(personal) && init.method === "DELETE") {
      server.keys = server.keys.filter((k) => k.id !== id(personal))
      return response({ revoked: true })
    }
    assert.fail("Unexpected path " + path)
  })
  return server
}

test("one approval creates isolated keys, verifies the scoped key and resumes the same portal", async (t) => {
  const server = await fixture(t)
  const start = await server.run()
  assert.equal(start.status, "sign_in")
  assert.equal(start.url, "https://login.example.test/?code=PUBLIC")
  assert.equal(server.calls.length, 1)
  const connected = await server.run()
  assert.equal(connected.status, "queued")
  assert.equal(connected.eval.state, "running")
  assert.equal(connected.api_credits.remainingUsd, 50)
  assert.equal(connected.app_env, ".env.zomma")
  assert.ok(!connected.workspace_env.startsWith(process.cwd()))
  assert.equal(git("check-ignore", connected.app_env).trim(), connected.app_env)
  for (const file of [connected.app_env, connected.workspace_env])
    assert.equal((await stat(file)).mode & 0o777, 0o600)
  const projectEnv = await readFile(connected.app_env, "utf8")
  assert.ok(projectEnv.includes(app) && !projectEnv.includes(personal))
  assert.ok((await readFile(connected.workspace_env, "utf8")).includes(personal))
  assert.deepEqual(connected.grant, { portal_id: portal, actions: [], allow_ask: true })
  server.state = "needs_login"
  const next = await server.run()
  assert.equal(next.login_setup_url, "https://account.example.test/login")
  server.state = "ready"
  assert.equal((await server.run([])).status, "ready")
  assert.equal(server.keys.length, 2)
  assert.equal(server.calls.filter((c) => c.path === "/auth/device/start").length, 1)
  assert.equal(server.calls.filter((c) => c.path.endsWith("/portals") && c.json).length, 1)
  await assert.rejects(server.run(["--url", "https://other.example.test/"]), /different account/)
  await assert.rejects(server.run(["--action", "read@1"]), /existing key permissions/)
})

test("--source names the project on sign-in only, and survives a rerun", async (t) => {
  const server = await fixture(t)
  const source = (path) =>
    server.calls.filter((c) => c.path === path).map((c) => c.init.headers["X-Zomma-Source"])
  await server.run([...target, "--source", "example-project"])
  await server.run()
  assert.deepEqual(source("/auth/device/start"), ["example-project"])
  assert.deepEqual(source("/auth/device/exchange"), ["example-project"])
  const signIn = (c) => c.path.startsWith("/auth/device/")
  assert.ok(server.calls.some((c) => !signIn(c)))
  for (const call of server.calls.filter((c) => !signIn(c)))
    assert.equal(call.init.headers["X-Zomma-Source"], undefined)
})

test("sign-in names the agent that started it, never its raw value", async (t) => {
  const server = await fixture(t)
  process.env.AI_AGENT = "claude-code_2-1-346_agent"
  await server.run([])
  // The person may finish the same sign-in from another terminal.
  process.env.AI_AGENT = "codex"
  await server.run([])
  const sent = server.calls.map((c) => [c.path.startsWith("/auth/device/"), c.init.headers["X-Zomma-Agent"]])
  assert.ok(sent.some(([signIn]) => signIn) && sent.some(([signIn]) => !signIn))
  for (const [signIn, agent] of sent) assert.equal(agent, signIn ? "claude-code" : undefined)
})

test("DO_NOT_TRACK sends neither name, even when set after the first run", async (t) => {
  const names = (call) => ["X-Zomma-Source", "X-Zomma-Agent"].filter((name) => name in call.init.headers)
  const run = [...target, "--source", "example-project"]
  const server = await fixture(t)
  process.env.DO_NOT_TRACK = "0" // the convention's way to say tracking is fine
  await server.run(run)
  assert.deepEqual(names(server.calls[0]), ["X-Zomma-Source", "X-Zomma-Agent"])
  process.env.DO_NOT_TRACK = "1"
  const first = server.calls.length
  await server.run(run)
  assert.ok(server.calls.length > first)
  for (const call of server.calls.slice(first)) assert.deepEqual(names(call), [])
})

test("an agent is recognized only by what it sets on the commands it runs", () => {
  const cases = [
    [{}, "none"],
    [{ CODEX_HOME: "/home/me/.codex", CURSOR_TRACE_ID: "a person's Cursor terminal" }, "none"],
    [{ AI_AGENT: "claude-code_2-1-346_agent", CODEX_THREAD_ID: "1" }, "claude-code"],
    [{ AI_AGENT: "devin@1" }, "devin"],
    [{ AI_AGENT: "github-copilot-cli" }, "copilot"],
    [{ AI_AGENT: "jane-doe-private-tool" }, "other"],
    [{ AGENT: "amp", CLAUDECODE: "1" }, "amp"],
    [{ CLAUDECODE: "1" }, "claude-code"],
    [{ CODEX_THREAD_ID: "1" }, "codex"],
    [{ CURSOR_AGENT: "1" }, "cursor"],
    [{ GEMINI_CLI: "1" }, "gemini-cli"],
  ]
  for (const [env, name] of cases) assert.equal(codingAgent(env), name, JSON.stringify(env))
})

test("sign-in without --source sends no source, and free text is refused", async (t) => {
  const server = await fixture(t)
  await assert.rejects(server.run(["--source", "Jane Doe <jane@example.com>"]), /--source/)
  assert.equal(server.calls.length, 0)
  await server.run([])
  assert.equal("X-Zomma-Source" in server.calls[0].init.headers, false)
})

test("start with just sign-in and add the confirmed target before issuing a scoped key", async (t) => {
  const server = await fixture(t)
  const start = await server.run([])
  assert.equal(start.status, "sign_in")
  assert.equal(server.keys.length, 0)
  assert.equal(server.calls.length, 1)

  const connected = await server.run(["--url", target[1], "--context", "Check an equipment record."])
  assert.equal(connected.portal_id, portal)
  assert.equal(connected.app_env, undefined)
  assert.equal(server.keys.length, 1)
  const connections = server.calls.filter((c) => c.path.endsWith("/portals") && c.json)
  assert.equal(connections.length, 1)
  assert.equal(connections[0].json.url, target[1])
  assert.equal(connections[0].json.context, "Check an equipment record.")

  server.state = "ready"
  server.actions = [{ name: "read_record", version: 2, effect: "read", available: true }]
  const ready = await server.run(["--action", "read_record@2"])
  assert.equal(ready.status, "ready")
  assert.deepEqual(ready.grant, {
    portal_id: portal,
    actions: [{ name: "read_record", version: 2 }],
    allow_ask: false,
  })
  assert.equal(server.calls.filter((c) => c.path === "/auth/device/start").length, 1)
})

test("choose a company and a connection before granting just the selected action", async (t) => {
  const server = await fixture(t)
  server.orgs.push({ id: "org_2", name: "Two" })
  server.enabled = false
  server.portals.push({ id: portal, url: target[1], name: "Team" })
  const plan = ["--url", target[1], "--action", "read_record@2"]
  await server.run(plan)
  assert.equal((await server.run(plan)).status, "choose_workspace")
  plan.push("--org", "org_1")
  assert.equal((await server.run(plan)).status, "api_disabled")
  assert.equal(server.keys.length, 0)
  plan.push("--enable-api")
  assert.equal((await server.run(plan)).status, "choose_connection")
  const choose = ["--portal", portal, "--action", "read_record@2"]
  assert.equal((await server.run(choose)).status, "waiting_for_actions")
  assert.equal(server.keys.length, 1)
  server.actions = [
    { name: "read_record", version: 2, effect: "read", available: true },
    { name: "edit_record", version: 4, effect: "write", available: true },
  ]
  const ready = await server.run(choose)
  assert.deepEqual(ready.grant, {
    portal_id: portal,
    actions: [{ name: "read_record", version: 2 }],
    allow_ask: false,
  })
  assert.equal(server.calls.filter((c) => c.path.endsWith("/portals") && c.json).length, 0)
  assert.equal(server.calls.filter((c) => c.path === "/auth/device/start").length, 1)
})

test("an interrupted setup reuses the connection request ID and retires only its own orphan", async (t) => {
  const server = await fixture(t)
  server.keys.push({ name: "Other", userId: "other", id: "pak_other" })
  server.lostKey = true
  await server.run()
  await assert.rejects(server.run(), /lost reply/)
  server.lostConnect = true
  await assert.rejects(server.run(), /No confirmation/)
  await server.run()
  const requests = server.calls.filter((c) => c.path.endsWith("/portals") && c.json)
  assert.equal(requests.length, 2)
  assert.ok(requests[0].init.headers["Idempotency-Key"])
  assert.deepEqual(requests[0], requests[1])
  assert.equal(server.keys.length, 3)
  assert.equal(server.keys[0].id, "pak_other")
})

test("the Node executable accepts a new .env as output before the file exists", async (t) => {
  const server = await fixture(t)
  const args = [...target, "--output", ".env"]
  // Node can consume its own flags even after the script name. Exercise the
  // real argument parser, with only the initial device response supplied.
  const start = {
    deviceCode: "private-device",
    userCode: "PUBLIC",
    verificationUri: "https://login.example.test/",
    expiresAt: expiry(),
    intervalSeconds: 0.001,
  }
  const preload = "globalThis.fetch = async () => Response.json(" + JSON.stringify(start) + ")"
  const output = execFileSync(
    process.execPath,
    [
      "--import",
      "data:text/javascript," + encodeURIComponent(preload),
      join(import.meta.dirname, "../cli.mjs"),
      "setup",
      ...args,
    ],
    { encoding: "utf8" },
  )
  assert.equal(JSON.parse(output).status, "sign_in")
  assert.ok(!output.includes(start.deviceCode))
  const ready = await server.run(args)
  assert.equal(ready.app_env, ".env")
  assert.equal(git("check-ignore", ".env").trim(), ".env")
  assert.ok((await readFile(".env", "utf8")).includes(app))
})

test("unsafe paths and URLs fail before login, preserving project files", async (t) => {
  const server = await fixture(t)
  await writeFile(".env.zomma", "keep me")
  await assert.rejects(server.run(), /Kept the existing/)
  assert.equal(await readFile(".env.zomma", "utf8"), "keep me")
  git("add", "-f", ".env.zomma")
  await unlink(".env.zomma")
  await assert.rejects(server.run(), /untracked/)
  await symlink("not-a-key", ".env.other")
  await assert.rejects(server.run([...target, "--output", ".env.other"]), /unlinked/)
  for (const name of ["../.env", ".env.example", ".env.template", "credentials"])
    await assert.rejects(server.run([...target, "--output", name]), /private dotenv/)
  for (const url of [
    "http://plain.test",
    "https://someone:password@example.test",
    "https://site.test/?access_token=value",
  ])
    await assert.rejects(server.run(["--url", url]), /HTTPS/)
  assert.equal(server.calls.length, 0)
})

test("two agents in one project cannot race a browser approval", async (t) => {
  const server = await fixture(t)
  const result = await Promise.allSettled([server.run(), server.run()])
  assert.ok(result.some((x) => x.status === "fulfilled"))
  assert.equal(server.calls.filter((c) => c.path === "/auth/device/start").length, 1)
})

test("a denied approval grants nothing and a later sign-in can finish in one invocation", async (t) => {
  const server = await fixture(t)
  server.denied = true
  await server.run()
  await assert.rejects(server.run(), (e) => e.status === 410 && !e.message.includes("private-device"))
  assert.equal(server.keys.length, 0)
  server.denied = false
  server.pending = true
  const done = await server.run([...target, "--wait", "--output", ".env.zomma"])
  assert.equal(server.calls.filter((c) => c.path === "/auth/device/start").length, 2)
  assert.equal(done.app_env, ".env.zomma")
  assert.equal(server.keys.length, 2)
  server.revoked = true
  await assert.rejects(
    server.run(),
    (error) => error.message.includes("revoked") && !error.message.includes(personal),
  )
  assert.equal(server.keys.length, 2)
  assert.equal(server.calls.filter((c) => c.path === "/auth/device/start").length, 2)
})

test("a workspace-only setup never installs a personal key into the project", async (t) => {
  const server = await fixture(t)
  const result = await server.run(["--wait"])
  assert.equal(result.status, "workspace_ready")
  assert.equal(git("status", "--porcelain"), "")
  assert.equal(server.keys.length, 1)
  assert.equal((await server.run([])).workspace_env, result.workspace_env)
  assert.equal(server.keys.length, 1)
})

test("a ready portal can be used at once, without a map to wait for", async (t) => {
  const server = await fixture(t)
  server.state = undefined
  server.actions = [{ name: "get_carrier_snapshot", version: 1, effect: "read", available: true }]
  const args = ["--url", "https://safer.example.test/", "--action", "get_carrier_snapshot@1"]
  await server.run(args)
  const connected = await server.run(args)
  assert.equal(connected.status, "ready")
  assert.equal(connected.map, undefined)
  assert.deepEqual(connected.grant.actions, [{ name: "get_carrier_snapshot", version: 1 }])
})
