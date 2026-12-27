# Track a task and recover a retry

Every action submits a job. The first response is a receipt. Store it before waiting. A task can finish, need a person or report uncertainty about a change.

## Read the receipt

A response like this tells you where to check for the result.

```json
{
  "id": "pt_example",
  "state": "queued",
  "status_url": "/api/v1/portals/portal_example/tasks/pt_example",
  "job_url": "https://workspace.example.com/jobs/example"
}
```

Request `GET /portals/{portal_id}/tasks/{id}` with the submitting key. MCP clients call `get_task` with `task_id`. On platform MCP, include `portal_id` too. A returned path beginning in `/api/v1/` already includes the API prefix. Resolve it on your configured API origin. Open `job_url` in the signed-in web app.

## Handle each state

If a task fails, check its job and any change in the source portal before submitting more work. If your caller stops waiting, keep the task ID. Desktop work can take several minutes. Resume from a background worker with the same ID.

| State | Next step |
| --- | --- |
| `queued`, `starting`, `running` | Poll the same task every few seconds. A desktop may be starting or reconnecting. |
| `ready` | Mapping or action design finished. Inspect the catalog and coverage. |
| `succeeded` | Check `result` and `evidence`. For a test build inspect the datasets. |
| `needs_login` | Follow the connection's [sign-in handoff](https://docs.zommalabs.com/authentication). |
| `needs_input` | Read `question`. A person can reply on the job. A permitted personal key can submit a nonsecret answer. |
| `needs_review` | A person reviews the job in the web app. |
| `blocked`, `failed`, `cancelled` | Inspect what happened. A cancelled job can leave an earlier change in place. |
| `uncertain` | Check the source record and replay before retrying a write. |
| `removed` | The job or its retained data is no longer available. |

For a nonsecret answer use `POST /portals/{portal_id}/tasks/{id}/answer` with `{"answer":"Use the Seattle warehouse."}` or `answer_task`. To request cancellation, use `POST /portals/{portal_id}/tasks/{id}/cancel` with `{}` or `cancel_task`. Send a new request ID for each answer or cancellation.

## Retry safely

Persist a request ID and the exact request before you send it. For writes, use `Idempotency-Key` with 1–128 visible ASCII characters and no spaces. With MCP use `request_id`. Retry with the same key, method, path, query, body bytes and transport. The original response can be a queued receipt. Read the task for its latest state.

| Response | Recovery |
| --- | --- |
| 400 or 422 | Inspect the schema and correct the request. Use a new ID for a changed operation. |
| 401 | Check key expiry, revocation and the configured API base. |
| 403 or 404 | Confirm the workspace, role, connection and allowed version. Recheck which key created the task. |
| 409 | Check the error detail. A payload changed, an operation is pending or a resource conflicts. |
| 429 | Wait the number of seconds in `Retry-After`. Poll the same task. |
| 5xx or no acknowledgment | Recover the receipt with the exact original request. Inspect the source if the outcome is unclear. |

`request_pending_or_indeterminate` means a request may have reached the application. `request_completed_response_removed` means a retained receipt no longer contains the result. In either case, inspect the resource or job before doing more work. [Walk through a duplicate submission](https://docs.zommalabs.com/guides/prevent-duplicate-submissions).

## Download a result

Call `list_files` or `GET /portals/{portal_id}/tasks/{id}/files`. Fetch a published `download_url` through the authorized HTTP endpoint. Treat filenames as untrusted. The job's private filesystem is unavailable.

```js
import { zomma } from "./zomma.mjs"

const portal = zomma().portal(process.env.PORTAL_ID)
const files = await portal.files(process.env.TASK_ID)
for (const file of files) {
  const response = await portal.download(process.env.TASK_ID, file.id)
  const bytes = await response.arrayBuffer()
  console.log(file.id, bytes.byteLength)
}
```

## Request limits

The workspace API accepts up to 120 requests a minute per person and 600 per workspace, in addition to job limits. Use 2 MiB or less for JSON request bodies and 10 MiB or less per uploaded file. File uploads use `POST /uploads` with multipart field `file`. Conversation messages use their own `turn_id`. Check each operation in the [API reference](https://docs.zommalabs.com/reference/api) for required headers.
