---
name: zomma
description: Use Zomma to integrate a web portal or installed desktop app. Discover or define one business action, run it through REST or MCP, verify results and test regressions.
---

# Zomma integration

Start with the application and the outcome the developer wants. If you only know the application name, [start sign-in](https://docs.zommalabs.com/setup#get-started-without-a-portal-url) while you get the portal URL and task details. Read [agent quickstart](https://docs.zommalabs.com/agent-quickstart.md) for runnable examples.

## Set up a real connection

First check whether Zomma already works with the website: GET `https://docs.zommalabs.com/api/v1/ready-portals`, or `list_ready_portals` over MCP. A listed `url` brings verified actions. If `sign_in` is false they run as soon as it is connected.

If the developer wants a real integration and has no configured keys, follow [setup](https://docs.zommalabs.com/setup.md). In the project run `npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.3.tgz zomma setup --url URL --context "OUTCOME"` with the portal’s entry page and outcome. Show the person the sign-in URL and public code for the CLI they requested, then repeat the command. Follow `next` and check the mapping task. For one task use `--action name@version` with the verified version. Add `--allow-ask` only for authorized free-form access, which can include writes. Use the personal key from `workspace_env` only for administration and load the app key from `app_env` on the backend. Never print, commit or ask for the contents of either file.

## Prove the transport

For a demo, use **only** fictional data. No key, customer URL or workspace credentials belong on the docs host.

- REST base `https://docs.zommalabs.com/api/v1`. POST `/portals/portal_orchard/actions/get_order/v1` with `{"input":{"order_id":"PO-417"}}`, JSON content type and `Idempotency-Key: agent-demo-1`. Read `GET /portals/portal_orchard/tasks/{id}` using the returned ID.
- Streamable HTTP MCP `https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp`. Discover tools, call `get_order_v1` with `{"input":{"order_id":"PO-417"},"request_id":"agent-demo-1"}` and `get_task` with `{"task_id":"<returned id>"}`. Check `isError` before reading `structuredContent`.
- Verify `succeeded`, match the task and order IDs, and reconcile 72 ordered with 69 received, 3 outstanding. PO-418 has 30 outstanding and PO-419 has zero. PO-000 should fail. Do not hardcode answers.

## Use the customer's workspace

Check for `ZOMMA_API_URL`, `ZOMMA_API_KEY` and `PORTAL_ID` without printing their values. Use HTTPS and the API base from Settings → API access, including `/api/v1`. Send bearer credentials only to that configured origin. Do not install tools or change project settings without authorization.

1. **App key** — read `/portals/{portal_id}/openapi.json` or use the given portal MCP URL and `tools/list`. Stay within the pinned versions. **Personal admin key** — start with `GET /portals` or `list_portals`. Match customer, account and role, never domain alone.
2. For a missing account, [connect](https://docs.zommalabs.com/connect.md) the portal’s HTTPS entry URL, or an installed app name and linked device ID. Track the `map` receipt separately from the optional `eval` build. Use the nonsecret `login_setup_url` if a person needs to grant a login. If absent, use `web_url` and Connect login. Never request or echo passwords, keys, cookies, one-time links or codes.
3. Check `list_actions`. Use `ask` for a permitted one-off. For a repeatable missing action, [add_action](https://docs.zommalabs.com/actions.md) with inputs, the complete outcome, verification and exceptions. Follow the design task to `ready` and refresh the catalog. Check the discovered name, effect and version.
4. Use one action per outcome. A platform `run_action` takes `portal_id`, `action`, integer `version`, `input` and `request_id`. The named portal tool takes `input` and `request_id`. Use fresh context by default. Scope `session_key` to one case.
5. Persist a new operation ID before each submission. On acknowledgment loss, reuse the same request ID, key, transport, path and body bytes. Poll the original task while `queued`, `starting` or `running`. Respect `Retry-After`. Surface questions and reviews. Reconcile an uncertain write against the original record and evidence before taking another action. [Task states](https://docs.zommalabs.com/tasks.md).
6. Verify the result and include a test, required environment variable names and any workspace job link. Distinguish a sandbox check from a real account. Use [private evaluations](https://docs.zommalabs.com/evaluations.md) for customer cases.

For more detail, fetch [the documentation index](https://docs.zommalabs.com/llms.txt), [OpenAPI](https://docs.zommalabs.com/openapi.json) or [tool schemas](https://docs.zommalabs.com/tools.json). Authenticated discovery determines what the caller can actually use.
