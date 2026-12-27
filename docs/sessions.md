# Choose fresh context or a persistent session

A connection keeps the specialist's knowledge of the application. Tasks are **stateless** by default. Each starts with fresh conversation context. For a **stateful** workflow, give related tasks the same session key.

## Does each request need a new agent?

No. Use the same connection each time. For order lookups, omit `session_key`. Each task uses the existing account and the specialist's instructions. The calling app can fetch a result without managing prior conversations or creating a new specialist per request.

## Continue one case

Give related requests the same opaque `session_key` within one connection. Wait for the earlier job before continuing. Keep a different key for each case. Avoid names, emails or patient IDs in key values.

```js
import { zomma } from "./zomma.mjs"

const portal = zomma().portal(process.env.PORTAL_ID)
const flow = portal.inCase("case-8fa3")
const first = await flow.ask("Read PO-417 and remember the vendor reference.", {
  requestId: "case-8fa3-lookup"
})
const before = await flow.wait(first)
if (before.state === "succeeded") {
  const next = await flow.ask("Check that reference against the receipts. Read only.", {
    requestId: "case-8fa3-reconcile"
  })
  console.log(await flow.wait(next))
}
```

Reset the handoff with `POST /portals/{portal_id}/sessions/reset` and `{"session_key":"case-8fa3"}`, `reset_session` or `flow.reset({requestId: "case-8fa3-reset"})`. Resetting a handoff does not undo changes or delete the recorded jobs.

## Keep a conversation

For ongoing planning and follow-up with the specialist, use a personal key and start a conversation. Use distinct IDs for each turn.

| Step | REST | Platform MCP |
| --- | --- | --- |
| Start | `POST /conversations` with `{"specialistId":"<specialist id>"}` | `start_conversation` |
| Send | `POST /conversations/{id}/messages` with `{"turn_id":"t_123","message":"Check our receiving policy."}` | `message` |
| Follow | `GET /turns/{turn_id}` | `get_turn` |
| Read | `GET /conversations/{id}/messages` | `get_messages` |

Keep the conversation ID. Check `stream.status` for completion and read the assistant's `content` blocks. For MCP messages, include `request_id` as well as `turn_id` and omit streaming. See [workspace tools](https://docs.zommalabs.com/workspace).
