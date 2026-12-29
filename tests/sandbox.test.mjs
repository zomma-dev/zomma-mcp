import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { test } from "node:test"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"
import { start } from "../sandbox/http.mjs"
import { handle } from "../sandbox/index.mjs"
import { mcp } from "../mcp.mjs"
import { sandbox, zomma } from "../zomma.mjs"
import { lookup } from "../examples/order-mcp.mts"

test("the TypeScript example distinguishes complete, missing and inconsistent orders", async (t) => {
  const server = await start()
  t.after(server.close)
  const client = await mcp({ sandbox: true, baseURL: server.baseURL, portalId: "portal_orchard" })
  const complete = await lookup(client, "PO-419", randomUUID())
  assert.equal(complete.remaining, 0)
  const swapped = {
    ...client,
    async call(name, input) {
      const task = await client.call(name, input)
      if (task.result) task.result.order_id = "PO-417"
      return task
    },
  }
  await assert.rejects(lookup(swapped, "PO-419", randomUUID()), /requested order/)
  await assert.rejects(lookup(client, "PO-000", randomUUID()), { status: 422 })
  const broken = {
    ...client,
    async call(name, input) {
      const task = await client.call(name, input)
      if (task.result) task.result.receipts = []
      return task
    },
  }
  await assert.rejects(lookup(broken, "PO-417", randomUUID()), /totals do not reconcile/)
})

test("a developer discovers a read, checks all three receipt ledgers and retries a lost acknowledgment", async (t) => {
  const server = await start()
  t.after(server.close)
  const probe = await fetch(server.baseURL + "/openapi.json", { method: "HEAD" })
  assert.equal(probe.status, 200)
  assert.ok(probe.headers.get("content-type").includes("application/json"))
  assert.equal(await probe.text(), "")
  const api = sandbox(server.baseURL)
  const [connection] = await api.portals()
  const portal = api.portal(connection.id)
  const [action] = await portal.actions()
  assert.equal(action.effect, "read")
  assert.ok((await portal.schema()).paths[action.path].post)
  for (const [order_id, remaining] of [
    ["PO-417", 3],
    ["PO-418", 30],
    ["PO-419", 0],
  ]) {
    const op = { requestId: randomUUID() }
    const send = () => portal.run(action.name, action.version, { order_id }, op)
    const receipt = await send()
    assert.equal(receipt.state, "queued")
    assert.equal((await send()).id, receipt.id)
    const task = await portal.wait(receipt)
    assert.equal(task.state, "succeeded")
    assert.equal(task.result.order_id, order_id)
    assert.equal(task.result.remaining, remaining)
    assert.equal(
      task.result.received,
      task.result.receipts.reduce((sum, item) => sum + item.quantity, 0),
    )
    assert.equal(task.result.ordered, task.result.received + remaining)
  }
  await assert.rejects(portal.run(action.name, 1, { order_id: "unknown" }), { status: 422 })
  await assert.rejects(portal.run("receive_goods", 1, {}), { status: 404 })
  await assert.rejects(portal.ask("This demo must not run instructions"), { status: 404 })
})

test("both scopes interoperate with the official MCP SDK over Streamable HTTP", async (t) => {
  const server = await start()
  t.after(server.close)
  for (const suffix of ["/mcp", "/portals/portal_orchard/mcp"]) {
    const platform = suffix === "/mcp"
    const client = new Client({ name: "buyer", version: "1" })
    await client.connect(new StreamableHTTPClientTransport(new URL(server.baseURL + suffix)))
    try {
      const tools = (await client.listTools()).tools
      const {
        structuredContent: { actions },
      } = await client.callTool({
        name: "list_actions",
        arguments: platform ? { portal_id: "portal_orchard" } : {},
      })
      const [action] = actions
      const scope = platform ? { portal_id: "portal_orchard" } : {}
      const name = platform ? "run_action" : action.tool
      assert.ok(tools.find((t) => t.name === name))
      assert.equal(
        tools.some((t) => t.name === "list_portals"),
        platform,
      )
      const args = {
        ...scope,
        ...(platform ? { action: action.name, version: 1 } : {}),
        request_id: randomUUID(),
      }
      const receipt = await client.callTool({ name, arguments: { ...args, input: { order_id: "PO-417" } } })
      assert.equal(receipt.isError, false)
      const check = await client.callTool({
        name: "get_task",
        arguments: { ...scope, task_id: receipt.structuredContent.id },
      })
      assert.equal(check.structuredContent.result.order_id, "PO-417")
      assert.equal(check.structuredContent.result.remaining, 3)
      assert.deepEqual(check.structuredContent, JSON.parse(check.content[0].text))
      assert.equal(
        (await client.callTool({ name, arguments: { ...args, input: { order_id: "invalid" } } })).isError,
        true,
      )
    } finally {
      await client.close()
    }
  }
})

test("keyless clients ignore ambient credentials and reject cross-origin calls and incorrect metadata", async (t) => {
  const server = await start()
  t.after(server.close)
  const prior = process.env.ZOMMA_API_KEY
  process.env.ZOMMA_API_KEY = "should-not-be-sent"
  t.after(() => {
    if (prior === undefined) delete process.env.ZOMMA_API_KEY
    else process.env.ZOMMA_API_KEY = prior
  })
  const api = sandbox(server.baseURL)
  assert.equal((await api.portals()).length, 1)
  const agent = await mcp({ sandbox: true, baseURL: server.baseURL })
  assert.equal((await agent.call("list_portals")).portals[0].id, "portal_orchard")
  assert.throws(() => zomma({ baseURL: "https://docs.zommalabs.com/api/v1" }))
  assert.throws(() => sandbox("https://other.example/api/v1"))
  const endpoint = server.baseURL + "/mcp"
  for (const [headers, status] of [
    [{ Authorization: "Bearer unused" }, 400],
    [{ Origin: "https://other.example" }, 403],
    [{ "MCP-Protocol-Version": "2026-07-28" }, 400],
  ]) {
    const res = await fetch(endpoint, {
      headers,
      method: "POST",
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "tools/list" }),
    })
    assert.equal(res.status, status)
  }
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "MCP-Protocol-Version": "2026-07-28", "MCP-Method": "server/discover" },
    body: JSON.stringify({
      id: 2,
      jsonrpc: "2.0",
      method: "server/discover",
      params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } },
    }),
  })
  assert.ok((await res.json()).result.supportedVersions.includes("2026-07-28"))
})

test("the ready portals are public, the same over REST and MCP, and separate from the practice account", async () => {
  const get = async (path) => {
    const res = await handle(new Request("https://docs.zommalabs.com/api/v1" + path))
    return { status: res.status, body: await res.json() }
  }
  const call = async (name, args = {}) => {
    const res = await handle(
      new Request("https://docs.zommalabs.com/api/v1/mcp", {
        method: "POST",
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name, arguments: args },
        }),
      }),
    )
    return (await res.json()).result
  }
  const listed = (await get("/ready-portals")).body
  assert.ok(listed.portals.length)
  assert.deepEqual((await call("list_ready_portals")).structuredContent, listed)
  for (const { id, url, actions } of listed.portals) {
    assert.equal(new URL(url).protocol, "https:")
    const full = await call("get_ready_portal", { ready_portal_id: id })
    assert.deepEqual(full.structuredContent, (await get("/ready-portals/" + id)).body)
    assert.deepEqual(
      full.structuredContent.actions.map((a) => a.name),
      actions.map((a) => a.name),
    )
  }
  assert.ok((await call("get_ready_portal", { ready_portal_id: "unknown" })).isError)
  assert.equal((await get("/ready-portals/unknown")).status, 404)
})
