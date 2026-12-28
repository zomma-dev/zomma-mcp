# Integrate Rippling with Zomma agents

If the request is simply “integrate Rippling with Zomma,” ask what the agent should do and where it can verify the result. The onboarding checklist below is a fictional example.

For a real integration without Zomma keys, [start browser sign-in](https://docs.zommalabs.com/setup#get-started-without-a-portal-url) while you clarify the task. Share the link and public code as soon as the CLI prints them, before writing code. The link expires in minutes. The CLI handles key creation. Signing in to Zomma grants no access to Rippling.

## Decide what needs the screen

If the answer lives inside Rippling, check [API access](https://developer.rippling.com/documentation/rest-api/essentials/how-to-get-api-access), [custom objects](https://developer.rippling.com/documentation/rest-api/guides/customobjects), [Rippling’s own MCP tools](https://developer.rippling.com/documentation/rippling-platform/rippling-mcp/overview) and approved reports first. Verify the exact field and role before requesting access.

> Rippling’s [customer terms](https://app.rippling.com/tos) and [user terms](https://app.rippling.com/legal/user) restrict automated access and sharing personal logins. Do not give Zomma a person’s Rippling credentials. Keep automated access to the Rippling interface out of the workflow unless your agreement expressly permits it. Check the [current terms](https://www.rippling.com/legal) with your administrator.

If the answer lives in a separate system, [connect that portal](https://docs.zommalabs.com/connect) with the approved role. Use the worker ID you already have or get it from [Rippling’s API](https://developer.rippling.com/documentation/rest-api). Send only what the lookup needs.

## Did the new hire receive their laptop?

For a receipt check, use a [dedicated action](https://docs.zommalabs.com/actions#add-a-repeatable-workflow) that matches the worker and device. A checklist can stay open after the laptop arrives. Keep its `completed` field separate from `laptop_received`.

| Evidence for this worker and laptop | `laptop_received` |
| --- | --- |
| The worker confirmed receipt | `true` |
| The worker explicitly reported it missing and no later evidence contradicts that report | `false` |
| Acknowledgment pending, device assigned, carrier marked delivered, or no access | `null` (unknown) |

Test the pending acknowledgment explicitly. Even a completed equipment checklist alone leaves receipt unknown.

## Try a fictional onboarding checklist

The [practice portal](https://docs.zommalabs.com/examples/onboarding.html) has three records and no sign-in. It answers a different question, “Is the equipment checklist complete?” It contains no laptop receipt records and has no connection to Rippling.

## Give it to your agent

```text
Read https://docs.zommalabs.com/guides/rippling.md. Build a Python tool for a separate equipment portal using Zomma. Test complete, pending, restricted and wrong-worker cases with fictional data. Only report false for a verified pending record. Reuse the starter’s lookup function and link to WORKSPACE.md unchanged. Leave Rippling and real accounts untouched.
```

## Test without a key

[Download the checklist starter](https://docs.zommalabs.com/checklist-starter.zip) and open the extracted `zomma-checklist` folder. You need Python 3.10 or later. The included tests use simulated REST and MCP responses and run offline with no dependencies. They check the worker ID, evidence and access errors.

```bash
python3 -m unittest discover -s tests
cd examples
python3 checklist.py W-101
python3 checklist.py W-102
python3 checklist.py W-103
```

| Worker | Visible record | `completed` | What to do |
| --- | --- | --- | --- |
| W-101 | Complete · EQ-701 | `true` | Store the reference with the result. |
| W-102 | Pending · EQ-702 | `false` | Keep the checklist open. |
| W-103 | Access restricted | `null` | Leave the employee’s status alone. Check access. |

Without `--workspace`, these scripts always use fictional records. With `--workspace`, missing settings return `unknown` and a setup hint. The last command exits 2 on purpose. A missing worker, denied permission, sign-in request or absent evidence also means unknown. In Python check `answer["completed"] is False` before treating a result as pending. A truthiness check would also catch `None`.

## Map the practice portal

For account setup, use [the CLI](https://docs.zommalabs.com/setup) or follow [WORKSPACE.md](https://docs.zommalabs.com/WORKSPACE.md) in the starter. If you plan to run the code below, start with `zomma setup` alone so the example can supply the action template when it connects. Keep credentials out of source control.

Use this step to verify a real Zomma desktop job in an enabled workspace. Connecting the practice page starts discovery and a private test copy and uses workspace resources. Skip this step for a local demo.

Stay in the starter’s `examples` folder. It includes [the action definition](https://docs.zommalabs.com/examples/equipment.json), [checklist.py](https://docs.zommalabs.com/examples/checklist.py) and the [Python client](https://docs.zommalabs.com/zomma.py). With a personal admin key, use the [workspace API address](https://docs.zommalabs.com/authentication) and a fresh request ID. Use the same ID only for a retry of this exact request.

```python [Python REST]
import json
import os
from pathlib import Path
from zomma import Zomma

api = Zomma()
target = "https://docs.zommalabs.com/examples/onboarding.html"
definition = json.loads(Path("equipment.json").read_text())
connection = api.connect(
    url=target, name="Equipment practice",
    context="Read the fictional equipment checklists. No sign-in or changes.",
    request_id=os.environ["ZOMMA_REQUEST_ID"],
    template=definition["template"],
)
print(connection["id"], connection["web_url"])
```

On platform MCP, call `connect_portal` with the same URL, context, request ID and `template` array. Check `get_portal` until the map is ready. Inspect the returned actions before using them. A template proposes a contract. Each connection still needs to verify it.

## Upgrade an existing example

The [equipment template](https://docs.zommalabs.com/examples/equipment.json) is version 2. It includes the worker ID read from the record. If you have the original practice connection, skip the connection creation above. Use its `PORTAL_ID`, a new `ZOMMA_REQUEST_ID` and a personal admin key to call `map_portal` or the Python client with the new template. This also refreshes the private test copy. Wait for the map to finish and grant the new version to a test key. Existing app keys stay pinned. A new connection can start directly with version 2.

```python
import json
import os
from pathlib import Path
from zomma import Zomma

portal = Zomma().portal(os.environ["PORTAL_ID"])
definition = json.loads(Path("equipment.json").read_text())
refresh = portal.map(template=definition["template"], request_id=os.environ["ZOMMA_REQUEST_ID"])
print(portal.wait(refresh["map"])["state"])
```

## Run one lookup

On the practice connection, choose **Copy setup for agent**. Keep the exact `ZOMMA_API_URL` and `PORTAL_ID`. Grant an app key access to the mapped read action. Save it as `ZOMMA_API_KEY` in backend secret storage. Use a new `ZOMMA_REQUEST_ID` for the lookup.

```bash [Python REST]
python3 checklist.py W-101 --workspace
```

For Python MCP, use the included [checklist_mcp.py](https://docs.zommalabs.com/examples/checklist_mcp.py). It uses the official Python MCP SDK to initialize a session, discover tools, verify the action contract, call the tool and fetch its task. Install the SDK inside a virtual environment. Choose one transport for a lookup. Running both examples with different IDs creates two jobs.

```bash [Python MCP]
python3 -m pip install 'mcp>=1.25,<2'
python3 checklist_mcp.py W-101 --workspace
```

Without `--workspace` the script only runs local samples. To test MCP calls offline, pass a test session to `lookup`. See the [protocol test](https://github.com/zomma-dev/zomma-mcp/blob/main/tests/test_checklist_mcp.py).

On the connection’s [MCP server](https://docs.zommalabs.com/mcp), look for `check_equipment_v2` in `tools/list`. If present, use these arguments with a fresh request ID. Read the task with `get_task`. For a retry, reuse the original transport, request ID and input.

```json [MCP]
{
  "name": "check_equipment_v2",
  "arguments": {
    "input": { "worker_id": "W-101" },
    "request_id": "practice-equipment-101-1"
  }
}
```

Expect a successful task with `result.worker_id` equal to `W-101`, `result.status` equal to `complete` and `result.source_ref` equal to `EQ-701`. The example checks the ID read from the record before returning the status. A mismatch, a blocked task or a result of `unknown` must never mark an employee as behind.

## Connect your own account

For a separate equipment system that permits automation, start with a read-only test account. Use [setup](https://docs.zommalabs.com/setup) with its approved entry URL. If a login is required, give the owner the returned `login_setup_url`. They can choose **Enter login** for the private 1Password form or **Use a saved login**. See [connecting your own vault](https://docs.zommalabs.com/authentication#use-your-own-1password). Never ask for a password in chat.

Read the equipment portal’s actual schema. If an existing action does not cover the task, use [add_action](https://docs.zommalabs.com/actions) with an instruction like this.

```text
Look up one worker by exact worker_id. Return the worker_id shown on the matched record, the equipment checklist status and source_ref. Never echo the input as proof. Use complete or pending only when the record explicitly supports it. If hidden, missing or ambiguous, return unknown. Never edit the profile or send a notification.
```

Refresh the catalog and adapt the example to the returned name, version, inputs and outputs. Restrict the role and app key to the intended task. Verify complete, pending and inaccessible cases as [private regression tests](https://docs.zommalabs.com/guides/regression-tests) before relying on the result.
