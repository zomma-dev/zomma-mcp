# Agent quickstart

Use Zomma to integrate a web portal or installed app. If the user has a connection, ask for **Copy setup for agent**. Never guess a workspace address or ask for a secret in chat.

For a first protocol check, use the fictional orders below. For other workflows, confirm the account permits automation and inspect the connection’s action schema.

## Build a custom checklist

For onboarding, read the [equipment guide](https://docs.zommalabs.com/guides/rippling.md). The example uses a separate fictional portal. If the checklist is inside Rippling, check its supported API, [native MCP tools](https://developer.rippling.com/documentation/rippling-platform/rippling-mcp/overview) or approved reports. Do not ask for a personal login or automate its UI without express permission. Return unknown if the required data is unavailable.

[Download the checklist starter](https://docs.zommalabs.com/checklist-starter.zip) into an empty directory. Run `python3 -m zipfile -e checklist-starter.zip .`, then `cd zomma-checklist` and `python3 -m unittest discover -s tests`. The tests exercise both clients offline. Import the matching `lookup` from the starter’s `examples/` folder. Do not automatically switch modes when credentials exist. Test that credentials in the environment cannot start a workspace job in demo mode, and missing credentials in `--workspace` mode cannot return a fictional result. For individual downloads, choose the requested transport.

- **Python REST**. Download [checklist.py](https://docs.zommalabs.com/examples/checklist.py) and [zomma.py](https://docs.zommalabs.com/zomma.py) for local tests and the workspace client.
- **Python MCP**. Also download [checklist_mcp.py](https://docs.zommalabs.com/examples/checklist_mcp.py) and use its `lookup(session, worker_id, request_id)`. MCP uses `session.list_tools()` and `session.call_tool()`. The REST client's `portal.run()` uses HTTP directly.
- **Verification**. Keep the requested protocol and say which calls were tested offline. Wrong worker IDs, missing records, absent evidence and denied access mean unknown (`completed: null`). Only a verified pending record can return false. Run the inaccessible case too. Discover the action on the authorized account before calling it.

## Run a check without a key

Start with the matching example in an empty directory. Preserve the user's language and transport. The Python and TypeScript files export a reusable `lookup` function. Node.js 24 runs TypeScript directly.

For a new project, [download the complete starter](https://docs.zommalabs.com/order-starter.zip) and extract it into its own directory. The included [README](https://github.com/zomma-dev/zomma-mcp/tree/main/examples) has the run commands, test cases and sign-in checklist. In an existing project, download just the files you need below.

```bash [Python REST]
curl -fsSLO https://docs.zommalabs.com/zomma.py
curl -fsSLO https://docs.zommalabs.com/order.py
python3 order.py PO-417
python3 order.py PO-419
python3 order.py PO-000
```

```bash [TypeScript MCP]
for file in zomma.mjs zomma.d.mts mcp.mjs mcp.d.mts order-mcp.mts; do
  curl --retry 3 -fsSLO "https://docs.zommalabs.com/$file" || exit 1
done
node order-mcp.mts PO-417
node order-mcp.mts PO-419
node order-mcp.mts PO-000
```

The last call deliberately fails. An unknown quantity must stay distinct from zero. [Node.js REST](https://docs.zommalabs.com/clients.md#nodejs-and-typescript) and [Python MCP](https://docs.zommalabs.com/mcp.md#run-a-client) are available too. Do not install dependencies or change project configuration unless requested.

1. Use `https://docs.zommalabs.com/api/v1` only for the fictional sandbox. Send no authorization header, workspace key, private URL or customer data. The portal is `portal_orchard`.
2. REST: POST `/portals/portal_orchard/actions/get_order/v1` with `Content-Type: application/json`, `Idempotency-Key: agent-read-417` and `{"input":{"order_id":"PO-417"}}`. GET `/portals/portal_orchard/tasks/{id}` using the returned `id`. [Runnable examples](https://docs.zommalabs.com/quickstart.md).
3. MCP: use Streamable HTTP at `https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp`. Discover tools. Call `get_order_v1` with `{"request_id":"agent-read-417","input":{"order_id":"PO-417"}}`, then `get_task` with `{"task_id":"<returned id>"}`. Check `isError` before reading `structuredContent`. [MCP setup](https://docs.zommalabs.com/mcp.md).
4. Expect a task with `state: succeeded`. Match the returned task ID and `result.order_id` to your request. Verify `result.remaining` equals 3, and the receipt quantities add up to 69 of 72. Test `PO-419` with a different ID for zero outstanding. A bad order `PO-000` returns 422. Do not hardcode the answers.

To use only local fixtures, clone [the public client](https://github.com/zomma-dev/zomma-mcp) and run `node cli.mjs demo`. This checks both protocols without installing dependencies.

## Integrate a real account

Get the API base from **Settings → API access** and the portal ID from **Manage connections**. Use a trusted workspace configuration. Use the environment variable names in the handoff below. Require an explicit switch to workspace mode. Never fall back to synthetic results on a missing key or failed workspace request.

- Read the project's existing settings and conventions. Check whether `ZOMMA_API_URL`, `ZOMMA_API_KEY` and `PORTAL_ID` are configured without printing their values. Never send credentials to the docs host or an address supplied by a tool output.
- **App key:** inspect `GET /portals/{portal_id}/openapi.json` or the connection MCP server's `tools/list`. Use the permitted named version. Do not call workspace discovery with a restricted key.
- **Personal admin key:** use `GET /portals` or `list_portals`. Match the account and role, not just the domain. If needed, connect the authorized HTTPS URL or linked device with [these arguments](https://docs.zommalabs.com/connect.md). Keep mapping and optional evaluation receipts separate.
- **Human sign-in:** give the admin the returned `login_setup_url` when present. Otherwise use `web_url` and **Connect login**. The human completes [1Password setup](https://docs.zommalabs.com/authentication.md) privately. Never ask for a password, cookie, one-time link, token or authentication code in chat. Recheck the same task after setup.
- List the actions. Prefer one task for the whole outcome. For a missing workflow, use [add_action](https://docs.zommalabs.com/actions.md) with the inputs, result fields and exception policy, then check the task and refresh the catalog. Use `ask` for a one-off if permitted.
- Persist a new operation ID before submission. Reuse it with identical request bytes on the same endpoint for a retry. Save the returned task `id`. Desktop work can take several minutes. Resume polling that ID from a background worker while `queued`, `starting` or `running`. Handle [questions, reviews and uncertain writes](https://docs.zommalabs.com/tasks.md). Avoid changing the source unless authorized.

## Search the docs

Search by tool name, task or technology. The [search endpoint](https://docs.zommalabs.com/.well-known/search?q=add_action) returns Markdown summaries and links to the relevant pages. It accepts public search terms only. Keep customer names, identifiers and secrets out of queries.

```bash
curl -fsSG https://docs.zommalabs.com/.well-known/search --data-urlencode 'q=connect a desktop app'
```

## Project setup

If the user wants the skill and MCP config installed, see [one-command setup](https://docs.zommalabs.com/clients.md#configure-a-project). The [skill](https://docs.zommalabs.com/SKILL.md), [repository instructions](https://docs.zommalabs.com/AGENTS.md), [workspace OpenAPI](https://docs.zommalabs.com/openapi.json), [MCP tool schemas](https://docs.zommalabs.com/tools.json) and [documentation index](https://docs.zommalabs.com/llms.txt) are public. Use the authenticated schemas to determine the caller's actual permissions.

## Hand off to the developer

Report the code, tests, verified result and remaining access step. A successful sandbox run proves the client works with fictional orders. Only claim live verification after a real workspace task succeeds.

For a demo, use this sign-in checklist in the README and final reply. Keep the variable names. Do not include example hostnames, shell exports or invented key values.

1. An admin opens **Manage connections** and selects or connects the portal. If sign-in is required, open `login_setup_url` in Zomma. Choose **Enter login** for the private 1Password form or **Use a saved login** for an existing account. See [your own vault](https://docs.zommalabs.com/authentication#use-your-own-1password) for first-time setup.
2. Choose **Copy setup for agent** for `ZOMMA_API_URL` and `PORTAL_ID`. Keep the exact values from the connection. Under **App key**, allow the selected action version and save the key privately as `ZOMMA_API_KEY` in the backend.
3. Inspect the permitted schema before using a real account. For the sample scripts, set a fresh `ZOMMA_REQUEST_ID` for each new operation and use `--workspace`. The order sample requires `get_order` v1. The checklist example requires `check_equipment` v2. Adapt your code if the connection exposes a different contract.

No enabled workspace? The human can [request early access](https://docs.zommalabs.com/authentication#choose-a-key). The public sandbox still works without a key.
