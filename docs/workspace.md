# Work with a Zomma workspace

Use the platform API or MCP server for ongoing conversations, procedures, evidence and schedules. A portal app key only works within its connection. The platform API uses the current permissions of your personal key.

## Find the right specialist

Use `GET /me` or `get_workspace` to confirm your identity, workspace and [remaining credit](https://docs.zommalabs.com/setup#check-api-credit). Use `GET /specialists` or `list_specialists` to find the specialist. For a connected portal, prefer its returned `specialist_id`. Treat every ID as an opaque string.

| Goal | Platform MCP | REST relative to the API base |
| --- | --- | --- |
| Inspect settings | `get_specialist` | `GET /specialists/{specialist_id}` |
| Read the current procedure | `get_procedure` | `GET /specialists/{specialist_id}/procedure-memory` |
| Inspect teaching questions | `get_teach` | `GET /specialists/{specialist_id}/teach` |
| Review case load | `case_overview` | `GET /specialists/{specialist_id}/cases/overview` |
| Read a case | `get_case` | `GET /specialists/{specialist_id}/cases/{case_id}` |
| Find recent jobs | `list_jobs` | `GET /specialists/{specialist_id}/jobs` |
| Read job evidence | `job_evidence` | `GET /specialists/{specialist_id}/jobs/{job_id}/evidence` |

[Continue a conversation](https://docs.zommalabs.com/sessions#keep-a-conversation) to discuss work and follow up. For a structured task in your application use the [portal action](https://docs.zommalabs.com/actions) directly.

## Access files and evidence

A portal task ID, job ID and conversation turn ID refer to different records. Use the task receipt's `job_id` for job-level operations. Use `job_files` on platform MCP for job artifacts and `list_files` on a portal for published task files. Keep evidence and downloaded records in authorized storage.

## Manage a linked computer

Use `GET /runtime-devices` or `list_computers` to list linked machines. An admin can assign an available machine with `POST /runtime-devices/bind` and `{"specialistId":"<id>","runtimeDeviceId":"<device>"}`. A null `runtimeDeviceId` moves the specialist to cloud execution. Link computers through Zomma Desktop. Check for active work before changing assignments.

## Discover other operations

The [API reference](https://docs.zommalabs.com/reference/api) includes schedules, procedure versions, job records, reports, datasets and replay assets. Check the method, required fields and current workspace permissions before calling. The [MCP tool list](https://docs.zommalabs.com/reference/tools) covers a subset optimized for agent work. For a missing permission, ask a workspace admin to check access. Do not switch to a broader credential automatically.
