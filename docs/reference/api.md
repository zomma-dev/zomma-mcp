# REST API reference

Find an operation, its request body and required parameters. Paths here already include `/api/v1`. Use the origin from your workspace's API base. For an immediately runnable example, use [the sandbox schema](https://docs.zommalabs.com/api/v1/openapi.json).

## Choose a schema

- [Public workspace OpenAPI](https://docs.zommalabs.com/openapi.json) is a reference snapshot with no customer records or credentials. Set `workspaceHost` to the hostname your admin provided. The default hostname is intentionally unroutable.
- `GET /api/v1/openapi.json` on your workspace host returns the current authenticated platform contract.
- `GET /api/v1/portals/{portal_id}/openapi.json` on your workspace host describes the callable action versions for the submitting key. Read `x-effect` and `x-result-schema` on each action.
- [MCP tool schemas](https://docs.zommalabs.com/tools.json) describe the platform server. Use `tools/list` for the actual tools in your session.

## Request conventions

Use a bearer key. Mutations marked `Idempotency-Key` require a unique request ID. Send JSON unless a route specifies multipart data. View [credential setup](https://docs.zommalabs.com/authentication), [HTTP errors](https://docs.zommalabs.com/tasks#retry-safely) or [a working first request](https://docs.zommalabs.com/quickstart).

Read `GET /api/v1/me` with a personal key to check [API credit](https://docs.zommalabs.com/setup#check-api-credit). If a submission returns HTTP 402 with `api_credit_exhausted`, pause new work. You can still retrieve the original task and its results.

<!-- operations -->
