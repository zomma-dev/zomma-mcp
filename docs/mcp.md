# Connect an MCP client

Zomma's remote MCP server lets a coding agent inspect tools and run tasks over Streamable HTTP. Try a fictional order with no sign-in. For a real customer, use the server URL from their authorized Zomma connection.

## Try it without a key

Add this URL as a remote MCP server in your client.

```text
https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp
```

Or configure the server in your project. These snippets are for the public, read-only demo.

```toml [Codex]
[mcp_servers.zomma-sandbox]
url = "https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp"
```

```json [Claude Code]
{
  "mcpServers": {
    "zomma-sandbox": {
      "type": "http",
      "url": "https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp"
    }
  }
}
```

```json [VS Code]
{
  "servers": {
    "zomma-sandbox": {
      "type": "http",
      "url": "https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp"
    }
  }
}
```

Use `.codex/config.toml` for a trusted Codex project, `.mcp.json` for Claude Code or `.vscode/mcp.json` for VS Code. Merge into existing settings. [Project setup](https://docs.zommalabs.com/clients#configure-a-project) can write the files for you. Restart or refresh the client and ask it to use the tool.

```text
Use Zomma to look up PO-417. Verify how many units are still due against the receipts and tell me the receipt number. Read only.
```

You should get **3 units outstanding** and receipt **R-101**. If your client only supports local stdio servers, use [the command-line client](https://docs.zommalabs.com/clients) or HTTP directly.

## Give it to your agent

```text
Read https://docs.zommalabs.com/agent-quickstart.md. Reuse the starter’s MCP lookup function with the public Zomma server. Check PO-417 against its receipts and test a complete and an invalid order. For real sign-in, link to its WORKSPACE.md unchanged. Leave configuration blank.
```

## Inspect the calls

Use `tools/list`. The portal URL fixes the account, so the agent can call `get_order_v1` directly. These are the `params` objects for two `tools/call` requests.

```json
{
  "name": "get_order_v1",
  "arguments": {
    "request_id": "lookup-417-1",
    "input": { "order_id": "PO-417" }
  }
}
```

Check `result.isError` and read the task ID from `result.structuredContent.id`. Replace the placeholder below.

```json
{"name":"get_task","arguments":{"task_id":"<returned id>"}}
```

Read `result.structuredContent.state` before using `result.structuredContent.result.remaining`. A tool can report a failure inside an HTTP 200 response. See [task states](https://docs.zommalabs.com/tasks). The [Node.js client](https://github.com/zomma-dev/zomma-mcp/blob/main/examples/order-mcp.mjs) and [Python client](https://github.com/zomma-dev/zomma-mcp/blob/main/examples/order_mcp.py) show both calls.

## Run a client

Start in an empty directory. Each client discovers the tool, submits a lookup and checks the receipt ledger. Node.js 24 runs the [TypeScript source](https://docs.zommalabs.com/order-mcp.mts) directly. Keep the `.mts` file to import its typed `lookup` function in your app. The Python version uses the official MCP SDK in a virtual environment.

```bash [TypeScript]
for file in zomma.mjs zomma.d.mts mcp.mjs mcp.d.mts order-mcp.mts; do
  curl --retry 3 -fsSLO "https://docs.zommalabs.com/$file" || exit 1
done
node order-mcp.mts PO-417
node order-mcp.mts PO-419
node order-mcp.mts PO-000
```

```bash [Node.js]
curl -fsSLO https://docs.zommalabs.com/zomma.mjs
curl -fsSLO https://docs.zommalabs.com/mcp.mjs
curl -fsSLO https://docs.zommalabs.com/order-mcp.mjs
node order-mcp.mjs PO-417
```

```bash [Python]
python3 -m pip install 'mcp>=1.25,<2'
curl -fsSLO https://docs.zommalabs.com/order_mcp.py
python3 order_mcp.py PO-417
```

The first order has 3 units due. The second has 0. The third is intentionally invalid and should fail with status 422. A client that validates the input enum may reject it locally. The [workspace instructions](https://docs.zommalabs.com/authentication#give-your-agent-the-right-settings) explain where to copy your exact server address. A sandbox result alone cannot verify a workspace login or its action names.

## Platform or portal server?

| | Platform | One portal |
| --- | --- | --- |
| Best for | Discovering accounts, building actions, managing jobs | Running selected actions from your app |
| Server | API base plus `/mcp` | API base plus `/portals/{portal_id}/mcp` |
| Workspace access | Personal key with the relevant permissions | App key or authorized personal key |
| Run a lookup | `run_action` with the account, name and version | Named tool, such as `get_order_v1` |
| Read a task | `get_task` with `portal_id` and `task_id` | `get_task` with `task_id` |

Try the platform version at `https://docs.zommalabs.com/api/v1/mcp`. Call `list_portals` and `list_actions` first.

```json
{
  "name": "run_action",
  "arguments": {
    "portal_id": "portal_orchard",
    "action": "get_order",
    "version": 1,
    "request_id": "platform-lookup-417",
    "input": { "order_id": "PO-417" }
  }
}
```

## Authenticate a workspace

[Start with the setup CLI](https://docs.zommalabs.com/setup) to create keys and get the exact `mcp_url`. The platform server accepts a personal key and offers `get_workspace` for identity and credit. The portal server accepts a scoped app key. MCP tools cannot issue credentials.

Copy **Platform MCP server** from **Settings → API access** or **MCP server** on the connection. Supply a bearer key through your client's secret configuration. Only send it to the workspace API. Here is a Codex example. Replace the URL with the exact value from Zomma.

```toml
[mcp_servers.zomma]
url = "https://YOUR_WORKSPACE_HOST/api/v1/mcp"
bearer_token_env_var = "ZOMMA_API_KEY"
```

Refresh the tools after a new map, permission change or action version. A key restricted to one connection cannot manage the workspace. For portal logins see [the human handoff](https://docs.zommalabs.com/authentication).

## Implement a transport

Use an [MCP SDK](https://modelcontextprotocol.io/docs/sdk) with Streamable HTTP. In a client that negotiates `2025-11-25`, send `initialize` and `notifications/initialized` before listing tools. Use `Accept: application/json, text/event-stream`. For `2026-07-28`, use `server/discover` with matching protocol metadata, `MCP-Protocol-Version` and `MCP-Method` headers, and `MCP-Name` on tool calls. Zomma replies with JSON and does not require sticky session routing.

A JSON-RPC `id` identifies a protocol message. The tool argument `request_id` protects the business operation across retries. Keep those separate. [Browse the tool catalog](https://docs.zommalabs.com/reference/tools).
