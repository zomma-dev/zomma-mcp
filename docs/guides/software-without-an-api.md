# Automate software without a usable API

If a portal has no API for a workflow, start with one task a person can finish on screen. Agree on the inputs, the evidence and the conditions that should stop the work. Give your application one versioned operation for that task.

## Start with the outcome

A clinic's purchasing team needs a supplier balance before it can reorder. Supplier staff can read an order and its receipts, but the integration cannot retrieve the receipt ledger through the vendor API. The caller needs an answer to “How many are still due?”

| Question | Contract |
| --- | --- |
| Which record? | One purchase order identified by `order_id` |
| What can change? | Nothing in the supplier system |
| How is it verified? | Sum posted receipts, then subtract from units ordered |
| When should it stop? | Duplicate matches, no access or an incomplete ledger |

Start with the vendor's supported API or export if it covers the complete check. When only a portal or desktop report has the evidence, [connect the account](https://docs.zommalabs.com/connect) and inspect `list_actions`. Use `add_action` to describe the missing outcome once.

## Check it in Python

Download [zomma.py](https://docs.zommalabs.com/zomma.py) and run this beside it. Change `PO-417` to `PO-418` and `PO-419` to verify partial, empty and complete ledgers.

```python
from uuid import uuid4
from zomma import Zomma

def outstanding(portal, order_id, operation_id):
    receipt = portal.run("get_order", 1, {"order_id": order_id}, request_id=operation_id)
    task = portal.wait(receipt)
    if task["state"] != "succeeded":
        raise RuntimeError(f"Check task {task['id']} ({task['state']})")
    row = task["result"]
    if row["order_id"] != order_id:
        raise ValueError("Wrong order")
    posted = sum(item["quantity"] for item in row["receipts"])
    if posted != row["received"] or row["ordered"] - posted != row["remaining"]:
        raise ValueError("Check the source ledger")
    return row["remaining"]

sample = Zomma.sandbox().portal("portal_orchard")
print(outstanding(sample, "PO-417", str(uuid4())))
```

Expect **3**. An invalid order such as `PO-000` raises `ZommaError`. Never turn a missing record into a zero balance.

## Deploy a narrow integration

After an authorized real lookup, check the returned name, version and fields against the function. Pin an app key to that version. Bind the connection ID to the customer in server configuration. Persist the business operation and its ID before the first request, then store the returned task ID. [Recover lost responses](https://docs.zommalabs.com/guides/prevent-duplicate-submissions) and keep past errors as [regression cases](https://docs.zommalabs.com/guides/regression-tests).
