// The public demo has no outbound requests, database, secrets or access to desktops.
import { createHash } from "node:crypto"
import ready from "../ready-portals.json" with { type: "json" }

const orders = new Map([
  ["PO-417", { ordered: 72, receipts: [{ reference: "D-801", number: "R-101", quantity: 69 }] }],
  ["PO-418", { ordered: 30, receipts: [] }],
  ["PO-419", { ordered: 12, receipts: [{ reference: "D-902", number: "R-102", quantity: 12 }] }],
])
export const portalId = "portal_orchard"
const base = "/api/v1/portals/" + portalId
const docs = "https://docs.zommalabs.com"
const action = {
  name: "get_order",
  version: 1,
  effect: "read",
  available: true,
  description: "Read an Orchard Supply order and its receipts. Try PO-417, PO-418 or PO-419.",
  path: base + "/actions/get_order/v1",
  tool: "get_order_v1",
  inputs: [{ name: "order_id", type: "string", description: "Purchase order number.", required: true }],
  outputs: [
    { name: "order_id", type: "string", description: "Order number read from the record.", required: true },
    { name: "ordered", type: "integer", description: "Units ordered.", required: true },
    { name: "received", type: "integer", description: "Units received.", required: true },
    { name: "remaining", type: "integer", description: "Units outstanding.", required: true },
    { name: "receipts", type: "array", description: "Recorded receipts.", required: true },
  ],
}
const info = {
  id: portalId,
  name: "Orchard Supply",
  web_url: docs + "/sandbox",
  mcp_url: base + "/mcp",
  openapi_url: base + "/openapi.json",
  sandbox: true,
}
const object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const input = object({ order_id: { type: "string", enum: [...orders.keys()] } })
const request_id = {
  type: "string",
  pattern: "^[!-~]{1,128}$",
  description: "Use one ID per lookup. Reuse it for its retry.",
}
const request = object({ input })
const int = { type: "integer" }
const str = { type: "string" }
const result = object({
  order_id: str,
  ordered: int,
  received: int,
  remaining: int,
  receipts: {
    type: "array",
    items: object({ reference: str, number: str, quantity: int }),
  },
})
const receipt = {
  id: str,
  portal_id: str,
  status_url: str,
  action: str,
  version: int,
  sandbox: { const: true },
}
const content = (schema) => ({ "application/json": { schema } })
const response = (schema, description, status = 200) => ({
  [status]: { description, content: content(schema) },
})
const schema = {
  openapi: "3.1.0",
  info: {
    title: "Zomma · Orchard Supply sandbox",
    version: "1.1.3",
    description:
      "Fictional orders and the public list of ready portals. Send no credentials. Use the workspace API for real accounts.",
  },
  servers: [{ url: docs }],
  externalDocs: { url: docs + "/sandbox" },
  paths: {
    "/api/v1/ready-portals": {
      get: {
        operationId: "list_ready_portals",
        responses: response({ type: "object" }, "Real websites Zomma works with"),
      },
    },
    "/api/v1/ready-portals/{ready_portal_id}": {
      get: {
        operationId: "get_ready_portal",
        parameters: [{ name: "ready_portal_id", in: "path", required: true, schema: str }],
        responses: response({ type: "object" }, "One portal's actions, fields and example inputs"),
      },
    },
    "/api/v1/portals": {
      get: { operationId: "list_portals", responses: response({ type: "object" }, "Practice accounts") },
    },
    [base + "/actions"]: {
      get: { operationId: "list_actions", responses: response({ type: "object" }, "Available read actions") },
    },
    [action.path]: {
      post: {
        operationId: action.tool,
        description: action.description,
        "x-effect": "read",
        "x-result-schema": result,
        parameters: [{ name: "Idempotency-Key", in: "header", required: true, schema: request_id }],
        requestBody: { required: true, content: content(request) },
        responses: response(object({ ...receipt, state: { const: "queued" } }), "Poll status_url", 202),
      },
    },
    [base + "/tasks/{task_id}"]: {
      get: {
        operationId: "get_task",
        parameters: [{ name: "task_id", in: "path", required: true, schema: str }],
        responses: response(
          object({ ...receipt, state: { const: "succeeded" }, result, evidence: str }),
          "Completed lookup",
        ),
      },
    },
  },
}
// Public facts about real websites. Nothing here opens one.
const list = () =>
  Response.json({
    portals: ready.portals.map(({ notes, examples, actions, ...entry }) => ({
      ...entry,
      actions: actions.map(({ name, description, effect }) => ({ name, description, effect })),
    })),
  })
const entry = (id) => {
  const found = ready.portals.find((item) => item.id === id)
  return found
    ? Response.json(found)
    : error("That portal isn't listed. Any HTTPS site can still be connected by its URL.", 404)
}
const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x)
const keys = (value, ...names) =>
  isObject(value) && Object.keys(value).length === names.length && names.every((n) => Object.hasOwn(value, n))
const error = (detail, status = 400) => Response.json({ detail }, { status })
const stub = (id) => ({
  id,
  portal_id: portalId,
  action: action.name,
  version: 1,
  status_url: base + "/tasks/" + id,
  sandbox: true,
})
function run(data, key) {
  if (typeof key !== "string" || !/^[!-~]{1,128}$/.test(key))
    return error("Send Idempotency-Key (1–128 printable ASCII characters without spaces).")
  if (!keys(data, "input") || !keys(data.input, "order_id") || !orders.has(data.input.order_id))
    return error('Use {"input":{"order_id":"PO-417"}}. Only PO-417, PO-418 and PO-419 are available.', 422)
  const suffix = createHash("sha256").update(key).digest("hex").slice(0, 20)
  const id = "pt_demo_" + data.input.order_id + "_" + suffix
  return Response.json({ ...stub(id), state: "queued" }, { status: 202 })
}
function task(id) {
  const orderId = typeof id === "string" && /^pt_demo_(PO-\d{3})_[\da-f]{20}$/.exec(id)?.[1]
  const order = orders.get(orderId)
  if (!order) return error("Unknown practice task. Use the id returned by get_order.", 404)
  const { ordered, receipts } = order
  const received = receipts.reduce((n, row) => n + row.quantity, 0)
  return Response.json({
    ...stub(id),
    state: "succeeded",
    result: { order_id: orderId, ordered, received, remaining: ordered - received, receipts },
    evidence: `Orchard Supply sample · ${orderId} · ${received} of ${ordered} units received.`,
  })
}

const versions = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26"]
const serverInfo = { name: "zomma-sandbox", version: "1.1.3" }
const instructions =
  "Orders here are fictional. list_ready_portals is the real list of websites Zomma already works with. " +
  "Never send keys or private records. Try PO-417. Read get_task after each lookup. " +
  docs +
  "/agent-quickstart.md"
const portal = { portal_id: { type: "string", const: portalId } }
function tool(name, description, properties, call) {
  return {
    spec: {
      name,
      description,
      inputSchema: object(properties),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    call,
  }
}
function catalog(scoped) {
  const scope = scoped ? {} : portal
  return [
    ...(scoped
      ? []
      : [
          tool(
            "list_ready_portals",
            "List real websites Zomma already works with and what each can do. Connect one from a workspace.",
            {},
            list,
          ),
          tool(
            "get_ready_portal",
            "Read a listed portal's input and output fields, with example inputs.",
            { ready_portal_id: str },
            (args) => entry(args.ready_portal_id),
          ),
          tool("list_portals", "Find the practice account.", {}, () => Response.json({ portals: [info] })),
          tool("get_portal", "Read the practice connection.", scope, () =>
            Response.json({ ...info, actions: [action] }),
          ),
        ]),
    tool("list_actions", "Show practice actions and their input and result fields.", scope, () =>
      Response.json({ actions: [action] }),
    ),
    tool(
      scoped ? action.tool : "run_action",
      action.description + " Poll get_task with the returned id.",
      {
        ...scope,
        ...(scoped
          ? {}
          : { action: { type: "string", const: action.name }, version: { type: "integer", const: 1 } }),
        input,
        request_id,
      },
      (args) => run({ input: args.input }, args.request_id),
    ),
    tool(
      "get_task",
      "Read the verified quantity and evidence for a practice lookup.",
      { ...scope, task_id: str },
      (args) => task(args.task_id),
    ),
  ]
}
async function rpc(msg, scoped, headers) {
  const id = msg?.id ?? null
  const problem = (code, message, status = 200) =>
    Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status })
  if (!isObject(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string")
    return problem(-32600, "Expected one JSON-RPC request", 400)
  const { method, params = {} } = msg
  if (!isObject(params)) return problem(-32602, "Expected params to be an object")
  const version = headers.get("mcp-protocol-version")
  const declared = params._meta?.["io.modelcontextprotocol/protocolVersion"]
  const modern = declared != null || version === versions[0]
  if (version && !versions.includes(version)) return problem(-32022, "Unsupported protocol version", 400)
  if (
    modern &&
    (!version ||
      version !== declared ||
      headers.get("mcp-method") !== method ||
      (method === "tools/call" && headers.get("mcp-name") !== params.name))
  )
    return problem(-32020, "MCP metadata mismatch", 400)
  if (id === null && method.startsWith("notifications/")) return new Response(null, { status: 202 })
  if (typeof id !== "string" && !Number.isSafeInteger(id)) return problem(-32600, "Missing request ID", 400)
  const finish = (value) =>
    Response.json({ jsonrpc: "2.0", id, result: modern ? { ...value, resultType: "complete" } : value })
  const details = { capabilities: { tools: {} }, instructions }
  if (method === "initialize")
    return finish({
      ...details,
      serverInfo,
      protocolVersion: versions.slice(1).includes(params.protocolVersion)
        ? params.protocolVersion
        : versions[1],
    })
  if (method === "server/discover")
    return finish({
      ...details,
      supportedVersions: versions,
      _meta: { "io.modelcontextprotocol/serverInfo": serverInfo },
    })
  if (method === "ping") return finish({})
  const tools = catalog(scoped)
  if (method === "tools/list") return finish({ tools: tools.map((t) => t.spec) })
  if (method !== "tools/call") return problem(-32601, "Unknown method")
  const t = tools.find((x) => x.spec.name === params.name)
  if (!t) return problem(-32602, "Use tools/list for the available practice tools")
  const args = params.arguments ?? {}
  const fields = t.spec.inputSchema.properties
  if (
    !keys(args, ...Object.keys(fields)) ||
    Object.entries(fields).some(([k, v]) => Object.hasOwn(v, "const") && args[k] !== v.const)
  )
    return problem(
      -32602,
      "Match the input schema from tools/list. No private accounts or files are available.",
    )
  const res = t.call(args)
  const data = await res.json()
  if (!res.ok) data.status = res.status
  return finish({
    isError: !res.ok,
    structuredContent: data,
    content: [{ type: "text", text: JSON.stringify(data) }],
  })
}

export async function handle(request) {
  const { pathname: path, origin } = new URL(request.url)
  const { method, headers } = request
  if (headers.has("authorization"))
    return error("This demo takes no credentials. Use your workspace API for authenticated requests.", 400)
  if (headers.has("origin") && headers.get("origin") !== origin) return error("Use the same origin.", 403)
  if (method === "GET") {
    if (path === "/api/v1/openapi.json" || path === info.openapi_url) return Response.json(schema)
    if (path === "/api/v1/portals") return Response.json({ portals: [info] })
    if (path === "/api/v1/ready-portals") return list()
    if (path.startsWith("/api/v1/ready-portals/")) return entry(path.slice("/api/v1/ready-portals/".length))
    if (path === base) return Response.json({ ...info, actions: [action] })
    if (path === base + "/actions") return Response.json({ actions: [action] })
    if (path.startsWith(base + "/tasks/")) return task(path.slice((base + "/tasks/").length))
  }
  const mcp = path === "/api/v1/mcp" || path === info.mcp_url
  if (method === "POST" && (path === action.path || mcp)) {
    let data
    try {
      data = await request.json()
    } catch {
      return mcp
        ? Response.json(
            { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON" } },
            { status: 400 },
          )
        : error("Send a JSON object.")
    }
    return mcp ? rpc(data, path === info.mcp_url, headers) : run(data, headers.get("idempotency-key"))
  }
  if (mcp || path === action.path) return new Response(null, { status: 405, headers: { Allow: "POST" } })
  return error("Use the read-only practice routes in /api/v1/openapi.json.", 404)
}
