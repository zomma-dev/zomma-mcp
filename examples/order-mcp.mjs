// node examples/order-mcp.mjs PO-417 [--workspace]
import { randomUUID } from "node:crypto"
import { setTimeout as sleep } from "node:timers/promises"
import { mcp } from "../mcp.mjs"

const [orderId = "PO-417", mode, extra] = process.argv.slice(2)
if (extra || (mode && mode !== "--workspace")) throw new Error("Use ORDER_ID [--workspace]")
const portalId = mode ? process.env.PORTAL_ID : "portal_orchard"
const request_id = mode ? process.env.ZOMMA_REQUEST_ID : randomUUID()
if (!portalId || !request_id) throw new Error("Set PORTAL_ID and ZOMMA_REQUEST_ID for a workspace lookup.")
const client = await mcp({ sandbox: !mode, portalId })
const tools = await client.tools()
if (!tools.some((t) => t.name === "get_order_v1")) throw new Error("The key must allow get_order v1.")
let task = await client.call("get_order_v1", { input: { order_id: orderId }, request_id })
console.error("Task", task.id, task.job_url ?? "")
while (["queued", "starting", "running"].includes(task.state)) {
  if (mode) await sleep(3000)
  try {
    task = await client.call("get_task", { task_id: task.id })
  } catch (error) {
    if (error.status !== 429) throw error
    await sleep((error.retryAfter || 3) * 1000)
  }
}
if (task.state !== "succeeded") throw new Error(task.state + " — check the existing task " + task.id)
if ((task.sandbox || "order_id" in task.result) && task.result.order_id !== orderId)
  throw new Error("The result does not match the requested order.")
const { ordered, received, remaining, receipts } = task.result
if (
  ![ordered, received, remaining].every(Number.isSafeInteger) ||
  ordered - received !== remaining ||
  !Array.isArray(receipts) ||
  !receipts.every((row) => Number.isSafeInteger(row?.quantity)) ||
  receipts.reduce((sum, row) => sum + row.quantity, 0) !== received
)
  throw new Error("Order totals do not reconcile.")
console.log(JSON.stringify(task.result, null, 2))
