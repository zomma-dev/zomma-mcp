# Make your first API call

Read a purchase order and verify its outstanding quantity. These examples use a hosted, read-only fixture with three fictional orders. They need no key or package installation.

## Run the example

Want ready-to-run files? [Download the order starter](https://docs.zommalabs.com/order-starter.zip) and open the `zomma-orders` folder. Run `python3 order.py PO-417` or `node order-mcp.mts PO-417` with Node.js 24. [View all five examples](https://github.com/zomma-dev/zomma-mcp/tree/main/examples).

Choose one client. Each example submits one action, then reads its task. The sandbox completes on the first status check. A workspace task may take longer.

```bash [cURL]
base=https://docs.zommalabs.com/api/v1
portal="$base/portals/portal_orchard"
receipt=$(curl -fsS "$portal/actions/get_order/v1" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: first-read-417' \
  -d '{"input":{"order_id":"PO-417"}}')
id=$(printf '%s' "$receipt" | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')
curl -fsS "$portal/tasks/$id"
```

```python [Python]
import json
from urllib.request import Request, urlopen

portal = "https://docs.zommalabs.com/api/v1/portals/portal_orchard"
req = Request(
    portal + "/actions/get_order/v1",
    data=json.dumps({"input": {"order_id": "PO-417"}}).encode(),
    headers={"Content-Type": "application/json",
             "Idempotency-Key": "first-read-417"},
)
with urlopen(req) as response:
    receipt = json.load(response)
with urlopen(portal + "/tasks/" + receipt["id"]) as response:
    task = json.load(response)
if task["state"] != "succeeded":
    raise RuntimeError(task["state"])
if task["id"] != receipt["id"] or task["result"]["order_id"] != "PO-417":
    raise ValueError("Unexpected task or order")
print(task["result"])
```

```js [Node.js]
const portal = "https://docs.zommalabs.com/api/v1/portals/portal_orchard"
const response = await fetch(portal + "/actions/get_order/v1", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Idempotency-Key": "first-read-417",
  },
  body: JSON.stringify({ input: { order_id: "PO-417" } }),
})
if (!response.ok) throw new Error(await response.text())
const receipt = await response.json()
const status = await fetch(portal + "/tasks/" + receipt.id)
if (!status.ok) throw new Error(await status.text())
const task = await status.json()
if (task.state !== "succeeded") throw new Error(task.state)
if (task.id !== receipt.id || task.result.order_id !== "PO-417") throw new Error("Unexpected task or order")
console.log(task.result)
```

The shell command uses Python 3 to parse JSON. Save the Node.js example as `order.mjs` and run `node order.mjs`. For an agent client, follow the [MCP quickstart](https://docs.zommalabs.com/mcp).

## Check the result

HTTP 202 means Zomma accepted the request. Read the task ID from `id`. Once `state` is `succeeded`, the `result` object contains these fields.

```json
{
  "order_id": "PO-417",
  "ordered": 72,
  "received": 69,
  "remaining": 3,
  "receipts": [
    { "reference": "D-801", "number": "R-101", "quantity": 69 }
  ]
}
```

Check the task ID against the receipt and `order_id` against the order you asked for. The receipts add up to 69 units. Subtract that from 72 ordered to verify the three outstanding units. Run `PO-419` with a new request ID to check that your application displays **0**, even if it normally hides empty values.

## Give it to your agent

```text
Read https://docs.zommalabs.com/agent-quickstart.md. Reuse the starter’s REST lookup function in this project’s language. Test partial, complete and invalid orders in the public sandbox. For real sign-in, link to its WORKSPACE.md unchanged. Leave configuration blank.
```

## Move to a real workspace

Ready to connect your own account? [Have your coding agent handle sign-in and key setup](https://docs.zommalabs.com/setup).

On a connection, **Copy setup for agent** gives you the exact endpoints without a key. If you are setting up the connection yourself, [get the workspace address](https://docs.zommalabs.com/authentication#give-your-agent-the-right-settings) first. Leave it blank until you have it.

1. [Set up access](https://docs.zommalabs.com/authentication). Only use the API base and key from the same workspace.
2. [Connect the account](https://docs.zommalabs.com/connect) or use the connection your admin selected. Check its [action schema](https://docs.zommalabs.com/actions). `get_order` is a sample name.
3. Switch to a key restricted to the needed action version. Generate and store a unique ID for each new lookup. Use the [Python or Node client](https://docs.zommalabs.com/clients) to handle polling.
4. Save the task ID, check [task states](https://docs.zommalabs.com/tasks) and verify the result against an authorized record. Get permission before testing writes.

The sandbox host rejects authorization headers. Do not send private data to it.
