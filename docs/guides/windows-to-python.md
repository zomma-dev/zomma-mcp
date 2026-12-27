# Turn a Windows desktop app into a Python API

Use a linked computer when the required operation exists only in a locally installed program. A Zomma specialist works in the installed application. Your Python service sends the business request and reads the task.

## Check the integration shape first

In the [public repository](https://github.com/zomma-dev/zomma-mcp), run `python3 examples/order.py PO-418`. Expect 30 ordered, zero received and 30 outstanding. This tests the caller without Windows. It does not operate a remote machine.

## Link Windows

1. Install Zomma Desktop on a machine your organization authorizes for this work. Sign in and link it to the correct workspace.
2. Start the target application, check the intended account and confirm the report is accessible. Keep the machine online. Use synthetic records during setup.
3. With a personal admin key and [the Python client](https://docs.zommalabs.com/clients#python), inspect the available computers.

```python
from zomma import Zomma

for computer in Zomma().computers():
    print(computer["id"], computer.get("displayName"), computer.get("status"))
```

Choose the exact device. If no computer appears, verify the account and workspace in Zomma Desktop. A computer attached to another specialist or active session can return 409. Do not move it during someone else's run.

## Map the report

Set `DEVICE_ID` to the selected computer and `APP_NAME` to the installed app's name. Save a fresh `ZOMMA_REQUEST_ID`. The following code starts real jobs on an authorized workspace.

```python
import os
from zomma import Zomma

api = Zomma()
created = api.connect(
    app_name=os.environ["APP_NAME"],
    device_id=os.environ["DEVICE_ID"],
    context="Read the receiving report for one purchase order. Include posted receipts. Do not change inventory.",
    request_id=os.environ["ZOMMA_REQUEST_ID"],
)
portal = api.portal(created["id"])
print(created["web_url"], created["map"]["state"])
mapping = portal.wait(created["map"])
if mapping["state"] == "ready":
    print(portal.actions())
else:
    print(mapping["state"], mapping.get("message"))
```

A desktop app may require the authorized person to sign in on that machine. Do not include a password in the context. If the computer disconnects, follow the existing task while the desktop reconnects.

## Call the result from your backend

After discovery, check the schema. For an application with the same `get_order` v1 definition, grant only that version and run `python3 examples/order.py PO-418 --workspace` with an approved record and new request ID. Adapt the example if your action has a different contract. Verify the ledger on screen before deploying.
