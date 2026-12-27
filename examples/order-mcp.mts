// Node.js 24+ runs this file directly. No build step or MCP packages required.
import { randomUUID } from "node:crypto"
import { setTimeout as sleep } from "node:timers/promises"
import { mcp, type MCPClient } from "../mcp.mjs"
import { ZommaError, type Receipt } from "../zomma.mjs"

export type Order = {
  order_id?: string
  ordered: number
  received: number
  remaining: number
  receipts: Array<{ reference: string; number: string; quantity: number }>
}

export async function lookup(client: MCPClient, orderId: string, requestId: string): Promise<Order> {
  const tools = await client.tools()
  if (!tools.some((tool) => tool.name === "get_order_v1"))
    throw new Error("The connection must allow get_order v1.")
  let task = await client.call<Receipt<Order>>("get_order_v1", {
    input: { order_id: orderId },
    request_id: requestId,
  })
  console.error("Task", task.id, task.job_url ?? "")
  let delay = 0
  while (["queued", "starting", "running"].includes(task.state)) {
    if (delay) await sleep(delay)
    delay = 3000
    try {
      task = await client.call<Receipt<Order>>("get_task", { task_id: task.id })
    } catch (error) {
      if (!(error instanceof ZommaError && error.status === 429)) throw error
      delay = (error.retryAfter || 3) * 1000
    }
  }
  if (task.state !== "succeeded" || !task.result)
    throw new Error(task.state + " - check the existing task " + task.id)
  if ((task.sandbox || "order_id" in task.result) && task.result.order_id !== orderId)
    throw new Error("The result does not match the requested order.")
  const { ordered, received, remaining, receipts } = task.result
  if (
    ![ordered, received, remaining].every(Number.isSafeInteger) ||
    ordered - received !== remaining ||
    !Array.isArray(receipts) ||
    !receipts.every((r) => Number.isSafeInteger(r?.quantity)) ||
    receipts.reduce((sum, r) => sum + r.quantity, 0) !== received
  )
    throw new Error("Order totals do not reconcile.")
  return task.result
}

if (import.meta.main) {
  const [orderId = "PO-417", mode] = process.argv.slice(2)
  if (
    !orderId ||
    orderId === "--workspace" ||
    process.argv.length > 4 ||
    (mode !== undefined && mode !== "--workspace")
  ) {
    console.error("Use ORDER_ID [--workspace]. Try PO-417 for the public demo.")
    process.exit(1)
  }
  if (!mode && !["PO-417", "PO-418", "PO-419", "PO-000"].includes(orderId)) {
    console.error("The public demo only accepts fictional orders. Try PO-417 or configure --workspace.")
    process.exit(1)
  }
  const portalId = mode ? process.env.PORTAL_ID : "portal_orchard"
  const requestId = mode ? process.env.ZOMMA_REQUEST_ID : randomUUID()
  if (
    !portalId ||
    !requestId ||
    !portalId.trim() ||
    !requestId.trim() ||
    (mode && !(process.env.ZOMMA_API_KEY?.trim() && process.env.ZOMMA_API_URL?.trim()))
  ) {
    console.error(
      "Choose Copy setup for agent on your connection. Set ZOMMA_API_URL, PORTAL_ID, ZOMMA_API_KEY and ZOMMA_REQUEST_ID on your backend. https://docs.zommalabs.com/authentication",
    )
    process.exit(1)
  }
  try {
    const client = await mcp({ sandbox: !mode, portalId })
    console.log(JSON.stringify(await lookup(client, orderId, requestId), null, 2))
  } catch (error) {
    console.error(
      error instanceof ZommaError && error.status === 422
        ? "Invalid input (422). Check the order ID. The quantity is unknown."
        : "Could not verify the order. Check the connection and existing task before retrying.",
    )
    process.exitCode = 1
  }
}
