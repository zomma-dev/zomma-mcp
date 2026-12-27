// node examples/order.mjs PO-417 [--workspace]
import { pathToFileURL } from "node:url"
import { randomUUID } from "node:crypto"
import { sandbox, zomma, ZommaError } from "../zomma.mjs"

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
    !portalId?.trim() ||
    !requestId?.trim() ||
    (mode && !(process.env.ZOMMA_API_KEY?.trim() && process.env.ZOMMA_API_URL?.trim()))
  ) {
    console.error(
      "Choose Copy setup for agent on your connection. Set ZOMMA_API_URL, PORTAL_ID, ZOMMA_API_KEY and ZOMMA_REQUEST_ID on your backend. https://docs.zommalabs.com/authentication",
    )
    process.exit(1)
  }
  try {
    const data = await lookup(mode ? zomma() : sandbox(), portalId, orderId, requestId)
    console.log(JSON.stringify(data, null, 2))
  } catch (error) {
    console.error(
      error instanceof ZommaError && error.status === 422
        ? "Invalid input (422). Check the order ID. The quantity is unknown."
        : "Could not verify the order. Check the connection and existing task before retrying.",
    )
    process.exitCode = 1
  }
}
