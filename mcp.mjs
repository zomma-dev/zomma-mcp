/** A small Streamable HTTP client for Zomma's stateless JSON responses. */
import { SANDBOX_URL, verifyBase, ZommaError } from "./zomma.mjs"

export async function mcp({ sandbox = false, baseURL, apiKey, portalId, signal } = {}) {
  const base = verifyBase(baseURL ?? (sandbox ? SANDBOX_URL : process.env.ZOMMA_API_URL), sandbox)
  if (sandbox && apiKey != null) throw new TypeError("The sandbox takes no credentials.")
  const key = sandbox ? null : (apiKey ?? process.env.ZOMMA_API_KEY)
  if (!sandbox && !key) throw new TypeError("Set ZOMMA_API_KEY on your backend.")
  if (portalId !== undefined && !/^[A-Za-z0-9_][A-Za-z0-9_.@-]*$/.test(portalId))
    throw new TypeError("Invalid portalId")
  const url = base + (portalId ? "/portals/" + encodeURIComponent(portalId) : "") + "/mcp"
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }
  if (key) headers.Authorization = "Bearer " + key
  let counter = 0
  async function rpc(method, params, notification = false) {
    const id = notification ? undefined : ++counter
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers,
      signal,
      body: JSON.stringify({ jsonrpc: "2.0", method, id, params }),
    })
    if (!response.ok)
      throw new ZommaError("MCP returned HTTP " + response.status, {
        status: response.status,
        retryAfter: Number(response.headers.get("retry-after")) || undefined,
        requestId: params?.arguments?.request_id,
      })
    if (notification) return
    const packet = await response.json()
    if (packet.jsonrpc !== "2.0" || packet.id !== id) throw new ZommaError("Mismatched MCP response")
    if (packet.error) throw new ZommaError(packet.error.message, { detail: packet.error })
    return packet.result
  }
  const { protocolVersion, instructions } = await rpc("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "zomma-portals", version: "1.1.2" },
  })
  if (protocolVersion !== "2025-11-25") throw new ZommaError("Unsupported MCP protocol version")
  headers["MCP-Protocol-Version"] = protocolVersion
  await rpc("notifications/initialized", {}, true)
  return {
    instructions,
    tools: async () => (await rpc("tools/list", {})).tools,
    async call(name, args = {}) {
      const reply = await rpc("tools/call", { name, arguments: args })
      const data = reply.structuredContent
      if (reply.isError)
        throw new ZommaError(typeof data?.detail === "string" ? data.detail : "MCP tool failed", {
          status: data?.status,
          detail: data?.detail,
          requestId: args.request_id,
        })
      if (!data) throw new ZommaError("Missing structured tool result")
      if (name === "get_task" && data.id !== args.task_id)
        throw new ZommaError("The response belongs to a different task.")
      return data
    },
  }
}
