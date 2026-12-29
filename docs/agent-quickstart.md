# Agent quickstart

Build a portal or desktop integration with Zomma. For a real account, start below. For a keyless demo, skip to the [order lookup](https://docs.zommalabs.com/agent-quickstart#run-a-check-without-a-key) or [checklist](https://docs.zommalabs.com/agent-quickstart#build-a-custom-checklist). Never guess a URL or request secrets in chat.

## Set up an account and keys

If the developer asked you to integrate a real system, check for existing server credentials without printing them. With none, follow [setup](https://docs.zommalabs.com/setup.md) from the project directory. The CLI creates the keys and saves them privately.

**Check the [ready portals](https://docs.zommalabs.com/portals.md) first.** Zomma already works with those websites. Without a key, call `list_ready_portals` at `https://docs.zommalabs.com/api/v1/mcp` or GET `https://docs.zommalabs.com/api/v1/ready-portals`. Use the listed `url` in the command below and pin its actions with `--action name@version` in the same command.

**Only have the service name?** [Start sign-in without a portal URL](https://docs.zommalabs.com/setup#get-started-without-a-portal-url) and ask what to do and where to verify it. Keep examples separate from the customer's actual workflow. Once you know the portal URL and outcome, substitute them below.

```bash
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.3.tgz zomma setup \
  --url https://orders.example.com --context "Look up the remaining quantity by purchase order."
```

1. For a conversational agent with permission to submit arbitrary instructions, append `--allow-ask`. For one fixed task, omit it and pin the discovered version later with `--action name@version`.
2. Show the returned browser URL and public verification code to the requester. Tell them that approving authorizes workspace and key setup. Repeat the same command after approval. Use `--wait` if you can show the link while the process runs.
3. Follow `next`. Confirm ambiguous accounts. Give the owner `login_setup_url` only when needed. Monitor `map` and `eval` separately. Keep the personal key in `workspace_env` for administration. Load `app_env` privately in the backend. Never print either file.
4. Verify the connection schema or MCP tools, test an authorized record and check the result against the original. Report the workspace, task, outstanding steps and remaining credit. Never report a queued job as complete.

## Run a check without a key

Download the [order starter](https://docs.zommalabs.com/order-starter.zip) in an empty folder. It calls the public sandbox over HTTPS. Reuse the starter’s `lookup` function for the requested language and protocol. Preserve its checks for the order ID and receipt ledger.

```bash
curl --retry 3 -fsSLO https://docs.zommalabs.com/order-starter.zip
python3 -m zipfile -e order-starter.zip .
cd zomma-orders
```

Run **one** of these examples. Both export `lookup` for reuse. The last command deliberately exits with an error.

```bash [Python REST]
python3 order.py PO-417
python3 order.py PO-419
python3 order.py PO-000
```

```bash [TypeScript MCP]
node order-mcp.mts PO-417
node order-mcp.mts PO-419
node order-mcp.mts PO-000
```

Python REST needs Python 3.10+. TypeScript MCP runs directly on Node.js 24+. The [starter README](https://github.com/zomma-dev/zomma-mcp/tree/main/examples) covers Node.js REST, Node.js MCP and Python MCP too.

| Order | Check |
| --- | --- |
| PO-417 | Receipt R-101 accounts for 69 of 72 units. Return 3 due. |
| PO-418 | No receipts. Return 30 due. |
| PO-419 | Fully received. Return 0 due. |
| PO-000 | Invalid input (422). The balance is unknown. |

Verify the returned task ID, order ID and receipt totals. Use the actual response. Record one task ID from stderr with the evidence. If the network is unavailable, label the connection untested. A local mock cannot verify REST or MCP.

The public sandbox takes **only fictional IDs**, with no authorization header. Keep keys, private URLs and customer data out of it.

- [REST](https://docs.zommalabs.com/quickstart.md) uses `https://docs.zommalabs.com/api/v1`. POST `/portals/portal_orchard/actions/get_order/v1` with an `Idempotency-Key` and JSON `{"input":{"order_id":"PO-417"}}`. GET `/portals/portal_orchard/tasks/{id}` with the returned ID.
- [MCP](https://docs.zommalabs.com/mcp.md) uses Streamable HTTP at `https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp`. List tools, call `get_order_v1` with `{"request_id":"order-417","input":{"order_id":"PO-417"}}`, then call `get_task` with `task_id` set to the returned `id`. Check `isError` before reading `structuredContent`.

## Build a custom checklist

To [connect Rippling](https://docs.zommalabs.com/guides/rippling.md), use the team’s sign-in URL and describe the onboarding step to check. For an offline example, the starter below uses a fictional equipment checklist.

```bash
curl --retry 3 -fsSLO https://docs.zommalabs.com/checklist-starter.zip
python3 -m zipfile -e checklist-starter.zip .
cd zomma-checklist
python3 -m unittest discover -s tests
```

Reuse `lookup` from [checklist.py](https://docs.zommalabs.com/examples/checklist.py) for REST or [checklist_mcp.py](https://docs.zommalabs.com/examples/checklist_mcp.py) for MCP. The MCP client calls `session.list_tools()` and `session.call_tool()`. The included tests exercise both clients offline. A verified pending record means false. Missing evidence, a different worker or denied access means unknown (`completed: null`).

## Integrate a real account

Keep demo and workspace modes explicit, even when credentials exist. If a workspace request fails, never fall back to demo data.

1. With an app key, inspect the connection's `GET /portals/{portal_id}/openapi.json` or MCP `tools/list`. Use an allowed action version. With a personal admin key, `list_portals` first, match account and role, then [connect a site or device](https://docs.zommalabs.com/connect.md) if needed.
2. Give the owner the returned `login_setup_url` for [private sign-in](https://docs.zommalabs.com/authentication.md). If only `web_url` is present, use **Connect login**. Check the existing task after sign-in.
3. Prefer one action for the whole outcome. Use [add_action](https://docs.zommalabs.com/actions.md) for a missing workflow, then refresh the catalog. Use `ask` for a permitted one-off.
4. Save the operation ID before submission. Retry with identical bytes and ID at the same endpoint. Persist the returned task ID and [follow that task](https://docs.zommalabs.com/tasks.md) through questions or reviews. Check the source before repeating an uncertain write.

## Search the docs

Search by tool or task with [public terms only](https://docs.zommalabs.com/.well-known/search?q=add_action). Keep private data out of queries.

```bash
curl -fsSG https://docs.zommalabs.com/.well-known/search --data-urlencode 'q=connect a desktop app'
```

## Project setup

[Install the skill or MCP config](https://docs.zommalabs.com/clients.md#configure-a-project) when requested. See the [skill](https://docs.zommalabs.com/SKILL.md), [project instructions](https://docs.zommalabs.com/AGENTS.md), [OpenAPI](https://docs.zommalabs.com/openapi.json), [tool schemas](https://docs.zommalabs.com/tools.json) and [docs index](https://docs.zommalabs.com/llms.txt).

## Hand off to the developer

Include [WORKSPACE.md](https://docs.zommalabs.com/WORKSPACE.md) unchanged. Report which tests ran, their evidence and what remains unverified. Use the exact `ZOMMA_API_URL` and `PORTAL_ID` from the CLI or **Copy setup for agent**. Keep `ZOMMA_API_KEY` in backend secret storage. Set a fresh `ZOMMA_REQUEST_ID` per operation. Leave missing values blank. Only claim a workspace result after a successful `--workspace` test.
