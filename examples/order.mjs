// node examples/order.mjs PO-417 [--workspace]
import { pathToFileURL } from "node:url"
import { randomUUID } from "node:crypto"
import { sandbox, zomma } from "../zomma.mjs"

export async function lookup(client, portalId, orderId, requestId) {
  const portal = client.portal(portalId)
  const receipt = await portal.run("get_order", 1, { order_id: orderId }, { requestId })
  console.error("Task", receipt.id, receipt.job_url ?? "")
  const task = await portal.wait(receipt)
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
    throw new Error("The order does not reconcile. Inspect the task evidence.")
  return task.result
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [orderId = "PO-417", mode, extra] = process.argv.slice(2)
  if (extra || (mode && mode !== "--workspace")) throw new Error("Use ORDER_ID [--workspace]")
  const key = process.env.ZOMMA_REQUEST_ID
  if (mode && !(process.env.PORTAL_ID && key))
    throw new Error("Set PORTAL_ID and ZOMMA_REQUEST_ID for a workspace lookup.")
  const data = await lookup(
    mode ? zomma() : sandbox(),
    mode ? process.env.PORTAL_ID : "portal_orchard",
    orderId,
    mode ? key : randomUUID(),
  )
  console.log(JSON.stringify(data, null, 2))
}
