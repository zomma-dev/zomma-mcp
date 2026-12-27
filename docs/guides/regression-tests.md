# Regression-test a computer-use agent

Run the same cases before and after a change. Pin the dataset revision and expected answers. Check individual outcomes, including cases that once failed but currently pass.

## Build an answer key

Start with three synthetic cases. This Python check works with the [downloadable client](https://docs.zommalabs.com/clients#python) and no account.

```python
from uuid import uuid4
from zomma import Zomma

portal = Zomma.sandbox().portal("portal_orchard")
for order, due in {"PO-417": 3, "PO-418": 30, "PO-419": 0}.items():
    receipt = portal.run("get_order", 1, {"order_id": order}, request_id=str(uuid4()))
    task = portal.wait(receipt)
    if (task["state"] != "succeeded" or task["result"]["order_id"] != order
            or task["result"]["remaining"] != due):
        raise RuntimeError(f"Investigate {order} in task {task['id']}")
    print(order, "passed")
```

Expect three passes. Deliberately change the expected balance for PO-419 to 1 to confirm the test fails. This checks your integration code. Testing the worker itself needs a [private evaluation](https://docs.zommalabs.com/evaluations).

## Compare real runs

Use only approved records. Keep expected answers out of the worker's input. Inspect the generated cases, record the dataset revision, case IDs and procedure version and run a baseline. Repeat after the model or procedure changes. If the portal copy or labels also changed, record the difference before attributing a score change to the model.

A completed run can contain a wrong answer or no answer. Check evidence and scoring errors before trusting the aggregate. Keep ungraded examples separate from failures.

## Replay Ever failed

In the web app, open **Evaluate → dataset → Ever failed**. In MCP use `ever_failed`, then `run_evaluation` with `regression_revision`. Historical cases are grouped by saved revision. Use the subset that still represents the policy you want.

```python
import os
from zomma import Zomma

tests = Zomma().evaluations(os.environ["SPECIALIST_ID"])
dataset = os.environ["DATASET_ID"]
revision = int(os.environ["DATASET_REVISION"])
history = tests.ever_failed(dataset)
rows = [r for r in history["cases"] if r.get("dataset_revision") == revision]
if not rows:
    raise SystemExit("No past failures on this revision")
run = tests.run(dataset, regression_revision=revision,
                request_id=os.environ["ZOMMA_REQUEST_ID"])
print(run["run_id"])
```

Follow [the results](https://docs.zommalabs.com/evaluations#run-a-small-selection) until the run finishes. A replay uses the saved revision with the current test copy. A record without a saved revision is review-only. Never silently switch an empty selection to the whole dataset.
