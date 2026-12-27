# Prevent duplicate submissions after a timeout

Protect both the API request and the business transaction. Reuse a persisted operation ID to recover a lost receipt. Use a unique business reference to check what the target application actually saved.

## Simulate a lost acknowledgment

With [the Node client](https://docs.zommalabs.com/clients#nodejs-and-typescript), submit the same read twice. This example intentionally discards the first result until after the retry. It exercises receipt recovery against fictional data.

```js
import { sandbox } from "./zomma.mjs"

const portal = sandbox().portal("portal_orchard")
const lookup = () => portal.run("get_order", 1, { order_id: "PO-417" }, {
  requestId: "buyer-417-check-1"
})
const first = await lookup()
const retry = await lookup()
if (first.id !== retry.id) throw new Error("Two jobs for one request")
const task = await portal.wait(retry)
console.log(task.state, task.result.remaining)
```

Expect `succeeded 3` and a single receipt ID. The sandbox is stateless. It only demonstrates identical reads. Use the workspace practice page for writes and conflict handling.

## Reconcile a write

Suppose delivery D-927 adds two units to PO-417. A worker posts it but the client times out.

1. Save the original method, URL, exact body and request ID before submission. Record D-927 as the business reference.
2. If you already have a task ID, read that task. Otherwise repeat the original request with the same credential and idempotency key.
3. If the task is `uncertain` or the API reports `request_pending_or_indeterminate`, inspect the ledger and job evidence. A matching reference, quantity and order mean the delivery is already there.
4. Stop on a mismatch. A different request ID can start new work. Only submit again after confirming the earlier delivery was never posted.

## Test on a practice page

In an enabled workspace, choose **Manage connections → Try a sample → Try a delivery**. Use a new practice connection and grant `receive_goods` v1. The [example definition](https://docs.zommalabs.com/examples/receiving.json) asks Zomma to check for the reference before posting, reject excess units and verify the new balance. This is one job. Never point this example at a real order.

```js
import { zomma } from "./zomma.mjs"

const practice = zomma().portal(process.env.PRACTICE_PORTAL_ID)
const delivery = { order_id: "PO-417", reference: "D-927", quantity: 2 }
const send = () => practice.run("receive_goods", 1, delivery, { requestId: "delivery-D-927" })
const first = await send()
const retry = await send()
if (retry.id !== first.id) throw new Error("Inspect the delivery before continuing")
const task = await practice.wait(first)
console.log(task.state, task.result, task.evidence)
```

A clean practice ledger should drop from three outstanding units to one. Check the receipt in the replay. Trying four units against the original three with a new reference should stop without posting. Idempotency alone cannot guarantee exactly-once execution in a separate application.
