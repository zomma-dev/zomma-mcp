export const orders = {
  "PO-417": ["Packing cartons", 72, 69],
  "PO-418": ["Tape rolls", 30, 0],
  "PO-419": ["Reusable totes", 12, 12],
}
export function snippets(order = "PO-417") {
  const base = "https://docs.zommalabs.com/api/v1/portals/portal_orchard"
  const op = "sample-" + order.toLowerCase()
  return [
    [
      "cURL",
      "bash",
      `portal="${base}"
curl -fsS "$portal/actions/get_order/v1" \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: ${op}' \\
  -d '{"input":{"order_id":"${order}"}}'`,
    ],
    [
      "Python",
      "python",
      `from zomma import Zomma

portal = Zomma.sandbox().portal("portal_orchard")
receipt = portal.run("get_order", 1, {"order_id": "${order}"},
                     request_id="${op}")
print(portal.wait(receipt)["result"])`,
    ],
    [
      "Node.js",
      "js",
      `import { sandbox } from "./zomma.mjs"

const portal = sandbox().portal("portal_orchard")
const receipt = await portal.run("get_order", 1,
  { order_id: "${order}" }, { requestId: "${op}" })
console.log((await portal.wait(receipt)).result)`,
    ],
    [
      "MCP",
      "json",
      `{
  "name": "get_order_v1",
  "arguments": {
    "input": { "order_id": "${order}" },
    "request_id": "${op}"
  }
}`,
    ],
  ]
}
