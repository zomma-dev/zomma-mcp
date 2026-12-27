# MCP tool reference

Use the platform server to set up workflows. Use a portal-bound server to expose individual versions, such as `get_order_v1`. Always discover the available tools with `tools/list` using the intended key.

## Read the catalog

Each entry describes a platform tool and its JSON input schema. A portal-bound server removes the bound `portal_id` or `specialist_id` from its arguments. An app key exposes only permitted actions and task operations. [Download the catalog](https://docs.zommalabs.com/tools.json) or [connect an MCP client](https://docs.zommalabs.com/mcp).

For `tools/call`, check the JSON-RPC error first, then `isError`. Read `structuredContent` on success. When a tool starts a job, [follow its receipt](https://docs.zommalabs.com/tasks) before using its answer.

<!-- tools -->
