# Define and call actions

An action is a complete business task with a name, version, input fields and expected result. One call can find a record, reconcile a ledger and check the answer. You do not need to run a separate agent for each click.

## Use an existing action

Read `GET /portals/{portal_id}/actions` or call `list_actions`. Check the name, numeric version, `effect`, inputs, outputs and returned `path` and `tool`. The available names depend on the connection and key. A read action still starts a job.

An example from the fictional warehouse is `get_order` version 1. Its single input is `order_id`. It returns `order_id`, `ordered`, `received`, `remaining` and `receipts`. The app sends the following body to `POST /portals/{portal_id}/actions/get_order/v1` with a stable `Idempotency-Key`.

```json
{"input":{"order_id":"PO-417"}}
```

On portal MCP, call `get_order_v1` with the same body plus `request_id`. On platform MCP, call `run_action` with those arguments and `portal_id`, `action` and `version`. [Try the sandbox](https://docs.zommalabs.com/sandbox) or [read the task](https://docs.zommalabs.com/tasks).

## Ask for one task

Use `POST /portals/{portal_id}/ask` or `ask` to give a free-form instruction. This can perform real work. A restricted app key needs a separate grant for free-form requests.

```json
{
  "instruction": "For PO-417, compare the receipt dates with the promised date. Report any late delivery with its reference. Leave the order unchanged."
}
```

## Add a repeatable workflow

To make a new action, use admin access and `POST /portals/{portal_id}/actions` or `add_action`. Say which inputs identify the record, how to handle exceptions and what evidence the caller needs. Discovery inspects the workflow without carrying out the transaction. Use the same action to create an MCP tool and a versioned HTTP endpoint.

```python [Python]
import os
from zomma import Zomma

portal = Zomma().portal(os.environ["PORTAL_ID"])
design = portal.add_action(
    "Given order_id, return the ID read from the record, ordered, received, remaining and the receipt ledger. "
    "If two records match, ask which one. Do not post anything.",
    request_id=os.environ["ZOMMA_REQUEST_ID"],
)
task = portal.wait(design)
if task["state"] == "ready":
    print(portal.actions())
else:
    print(task["state"], task.get("job_url"))
```

```json [MCP]
{
  "name": "add_action",
  "arguments": {
    "portal_id": "<connection id>",
    "request_id": "orders-design-1",
    "instruction": "Given order_id, return the ID read from the record, ordered, received, remaining and the receipt ledger. If two records match, ask which one. Do not post anything."
  }
}
```

Follow the design task with `get_task`. Refresh `list_actions` and `tools/list` after it finishes. Use the returned name and schema, even if they differ from your proposed wording. Check the new version against a practice record before granting access.

## Inspect the definition

In the connection, select an action and open its definition. Here is a compact example of a portable definition for the same kind of workflow.

```json
{
  "template": [{
    "name": "get_balance",
    "version": 1,
    "effect": "read",
    "description": "Read the order and sum its posted receipts. Return units still due. Stop if the order is ambiguous.",
    "inputs": [{"name": "order_id", "type": "string", "description": "Purchase order number"}],
    "outputs": [{"name": "remaining", "type": "integer", "description": "Ordered minus received"}]
  }]
}
```

Download the complete [warehouse definitions](https://docs.zommalabs.com/examples/receiving.json) or [court document definitions](https://docs.zommalabs.com/examples/court.json). For all current definitions, use `GET /portals/{portal_id}/template` or `get_template` with management access.

## Use a definition on another account

If your software serves two warehouses, send the same `template` when connecting the second account. For an existing connection, submit it to `POST /portals/{portal_id}/map` or `map_portal`. Zomma checks what that account can actually do.

Definitions describe the work. They do not transfer login grants, memory, job history or evaluation records. Review descriptions for private examples before sharing. Use separate workspaces for unrelated customers, separate connections per account and a separate restricted key per integration.

## Pin application access

On the connection, select the required versions and create an app key. Leave free-form requests off unless the app needs them. Versions selected on a key stay pinned. Test a new version with a replacement key, reconcile pending work under the old key and then revoke it.
