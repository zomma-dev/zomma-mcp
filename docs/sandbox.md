# Explore the sandbox

Test an integration against a fictional purchasing portal. The public fixture exercises HTTP, MCP, retries, task polling and result parsing. It does not open a browser, run a model or access a workspace.

Start with a working [Python REST lookup](https://docs.zommalabs.com/clients#python) or [TypeScript MCP lookup](https://docs.zommalabs.com/mcp#run-a-client). Use only the fictional IDs below. For a real connection, [copy your workspace configuration](https://docs.zommalabs.com/authentication#give-your-agent-the-right-settings). Keep the two environments separate.

## Try different orders

<!-- interactive -->

| Order | Item | Ordered | Received | Remaining |
| --- | --- | --- | --- | --- |
| PO-417 | Packing cartons | 72 | 69 | 3 |
| PO-418 | Tape rolls | 30 | 0 | 30 |
| PO-419 | Reusable totes | 12 | 12 | 0 |

Check that `result.order_id` matches your request before using a balance. Use `PO-000` to exercise validation. The lookup returns HTTP 422. An MCP client sees `isError: true` and `structuredContent.status: 422`. Do not interpret invalid input as zero outstanding.

## Addresses

| Client | Address |
| --- | --- |
| REST base | `https://docs.zommalabs.com/api/v1` |
| Platform MCP | `https://docs.zommalabs.com/api/v1/mcp` |
| Portal MCP | `https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp` |
| Sandbox OpenAPI | [Download JSON](https://docs.zommalabs.com/api/v1/openapi.json) |

The demo supports `list_portals`, `get_portal`, `list_actions`, `run_action` and `get_task` on platform MCP. The portal server binds the account and exposes `list_actions`, `get_order_v1` and `get_task`. Use [the two MCP examples](https://docs.zommalabs.com/mcp) to compare the arguments.

## Run it locally

With Node.js 22 or later and Git, run the fixture and both clients in one process. No npm install is needed.

```bash
git clone https://github.com/zomma-dev/zomma-mcp.git
cd zomma-mcp
node cli.mjs demo PO-417
```

To keep the local fixture available for your app, run `node cli.mjs serve` in that checkout. Its REST base is `http://127.0.0.1:8787/api/v1` and MCP address is `http://127.0.0.1:8787/api/v1/mcp`. Stop it with Ctrl+C. Pass the local base to `Zomma.sandbox(base_url)` or `sandbox(baseURL)`. These clients ignore workspace keys.

## What this tests

The sandbox derives a repeatable task ID from the sample order and request ID. It has no customer accounts, persistent writes, file uploads, private evaluations or real job replays. It cannot test whether a live service will reject changed payloads on a retry. Use [an enabled workspace](https://docs.zommalabs.com/connect) for that.

The **Orchard Supply** sample under **Manage connections → Try a sample** uses a real Zomma job on a practice web page. That separate test consumes workspace resources. Only run it when you intend to start desktop work.
