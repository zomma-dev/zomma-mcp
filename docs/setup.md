# Sign up and create API keys

Give your coding agent a portal URL and an outcome. The Zomma CLI gives you a browser sign-in link, creates your first workspace and saves the keys where your code can use them. A new workspace starts with $50 of API credit. No card is required.

## Give it to your agent

Here is a complete request for a real Zomma job on a fictional website. Use the [offline checklist](https://docs.zommalabs.com/guides/rippling) instead if you just want to try the code without spending credit.

```text
Use Zomma to build an equipment checklist assistant for https://docs.zommalabs.com/examples/onboarding.html. Follow https://docs.zommalabs.com/setup.md. Give me the sign-in link, configure a free-form app key privately, and verify worker W-101. Read only. Don't print secrets.
```

For your own portal, use its HTTPS entry page without query strings, fragments or credentials. Give the agent the account and role to use, the outcome to verify and any limits on its authority. For a backend that only needs a fixed task, ask for a key limited to that action.

## Get started without a portal URL

If you have only the name of a service, your agent can start Zomma sign-in from the project directory with Node.js 22+ and Git. For an offline demo, skip sign-in.

```bash
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.2.tgz zomma setup
```

The first call in a new project returns a browser link and public code. Show both to the requester and explain that approval lets the CLI set up their workspace and keys. In the same message, ask only for the missing details, such as the outcome and the portal address. Keep passwords and private sign-in links out of chat.

After approval, run setup from the same directory with the confirmed `--url` and `--context` as shown below. This resumes the pending sign-in. To finish with just a workspace key, repeat the command without arguments. A later request for an app key may require another browser approval.

## Start setup

Run from the project directory on a trusted machine with Node.js 22+ and Git. This command starts real work after approval. It works with Python projects too.

```bash
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.2.tgz zomma setup \
  --url https://docs.zommalabs.com/examples/onboarding.html \
  --context "Read the fictional equipment checklist by worker ID. Make no changes." \
  --allow-ask
```

1. When the CLI prints `sign_in`, give the person who requested setup the returned `url` and public `code`. Sign in or sign up in the browser. Check the device and code before approving. This authorizes the CLI to manage keys with your workspace permissions. Never approve a request you did not start.
2. **Run the same command again** in the same directory after approval. An interactive terminal can add `--wait` on the first run to wait for approval automatically. The device secret stays local. Nobody needs to paste a password, token or MFA code into the terminal or chat. Sign-in tells Zomma which coding agent ran it, such as Claude Code or Codex, and the project named with `--source`, if any. Set `DO_NOT_TRACK=1` to send neither.
3. A new verified user gets a workspace with admin and API access. Existing users keep their memberships. The CLI creates a personal key, connects the portal, starts discovery and a separate private evaluation build, then verifies the requested app key. A queued task is a receipt. Check the result before saying it worked.

The CLI emits one JSON object per update. Read `status`, `next`, `portal_id`, `map`, `eval`, `actions`, `app_env`, `workspace_env`, `openapi_url` and `mcp_url` when present. These paths and task IDs are safe to use locally. Keep account details private.

## Choose what the app can do

The examples below use `zomma` from the [installed package](https://docs.zommalabs.com/clients). With no installation, use the same npx prefix as above.

| Goal | Command | Result |
| --- | --- | --- |
| Set up only the workspace | `zomma setup` | Personal key for platform REST or MCP |
| Learn a portal first | `zomma setup --url https://orders.example.com` | Personal key, connection, mapping and test copy |
| Use a known account | `zomma setup --portal PORTAL_ID --action get_order@1` | App key for one existing action version |
| Give an app free-form access | `zomma setup --portal PORTAL_ID --allow-ask` | App key that can submit instructions on that connection |
| Connect an installed app | `zomma setup --app "Orders" --device DEVICE_ID` | Same setup on an authorized [linked computer](https://docs.zommalabs.com/connect#connect-an-installed-application) |

**For a fixed integration**, omit `--allow-ask`. Once mapping finishes, run `zomma setup --action get_order@1` in the same directory, using the actual name and version from `actions`. Repeat `--action` for other versions your app needs. If a workflow is missing, [define one outcome](https://docs.zommalabs.com/actions#add-a-repeatable-workflow) with the personal key and wait for its version before granting access.

**For a conversational agent**, choose `--allow-ask` only with permission. It can request writes within the connected account's authority. A read-only instruction alone does not restrict a credential. Use a read-only account when required. You can combine this option with explicit action versions.

## Finish the connection

Repeat setup from the original directory and use the same `--output` filename when specified. Repeating the command checks the connection and reuses the keys.

| Response | Next step |
| --- | --- |
| `sign_in` | Sign in at the returned URL and rerun. An expired request gets a fresh link. |
| `choose_workspace` | Confirm the intended workspace and repeat with `--org ID`. |
| `api_disabled` | An authorized admin can append `--enable-api`. This changes access for the whole workspace. |
| `choose_connection` | Confirm the account. Replace URL and context with `--portal ID`, or use `--new` with the URL for another account. |
| `needs_login` | Give the account owner `login_setup_url` for [private sign-in or 1Password](https://docs.zommalabs.com/authentication#sign-in-to-a-portal). The portal may also require MFA or admin approval. |
| `waiting_for_actions` | Check `map`, inspect the available versions and repeat with the selected action. |
| `queued`, `starting`, `running` | Check again later. The test copy can finish independently of mapping. |
| `ready` | Check the granted schema or MCP tools. Test an authorized record, [verify the task](https://docs.zommalabs.com/tasks) and compare the result with the source. |
| Other state or error | Inspect `next`, the task and its evidence. Resolve any question or missing permission before repeating a write. |

Use [evaluations](https://docs.zommalabs.com/evaluations) with the personal key to seed the private copy and run regression tests. Building the copy does not authorize uploading customer records or starting a test run.

## Use the keys without printing them

- `workspace_env` points to a private file under `~/.config/zomma/projects/` with the **personal key**. Use it for managing connections, actions and evaluations. It carries your permissions. Keep it out of the application and source control.
- `app_env` points to **.env.zomma** by default. This file contains `ZOMMA_API_URL`, `PORTAL_ID` and the **app key** as `ZOMMA_API_KEY`. To create a new `.env` file, use `zomma setup --portal PORTAL_ID --action get_order@1 --output .env` with your own action and version. You can also choose `--output .env.local`. The CLI checks Git, updates the local ignore file if necessary and refuses to overwrite existing files. On Unix it creates owner-only key files.
- Use a private backend secret store for deployment. Exclude local credentials from images, build output, client bundles and logs. API keys cannot create more keys. Both expire by default after 90 days. Use a new env file to rotate, verify it and revoke superseded keys in **Settings → API access**.

After [installing the client](https://docs.zommalabs.com/clients), load the app file in a clean process. These examples only confirm that the key can read its schema.

```bash [Node.js]
node --env-file=.env.zomma --input-type=module -e '
  import { zomma } from "zomma-portals"
  const schema = await zomma().portal(process.env.PORTAL_ID).schema()
  console.log(Object.keys(schema.paths))
'
```

```python [Python]
# Install python-dotenv and the Zomma Python client.
import os
from dotenv import load_dotenv
from zomma import Zomma

load_dotenv(".env.zomma", override=True)
schema = Zomma().portal(os.environ["PORTAL_ID"]).schema()
print(list(schema["paths"]))
```

For MCP, supply the returned `mcp_url` and reference `ZOMMA_API_KEY` in your client's secret configuration. With the package installed, run `node --env-file=.env.zomma ./node_modules/.bin/zomma init codex --workspace` or replace `codex` with `claude`. Start the client with that app key in its environment. [Inspect the MCP calls](https://docs.zommalabs.com/mcp#inspect-the-calls).

## Check API credit

Use the **personal key** with `GET /api/v1/me` or platform MCP `get_workspace`. In the SDKs, use `Zomma().workspace()` in Python or `await zomma().workspace()` in Node.js. The response includes `apiCredits`. Setup reports the same snapshot as `api_credits`.

```json
{"apiCredits":{"grantedUsd":50,"remainingUsd":49.87,"exhausted":false}}
```

A new workspace receives $50 once. Developer workspaces share it across agent work, including discovery, conversations and evaluation jobs. Model input, output and cached tokens use the model's token rates. There is no per-key or per-action fee. Existing workspaces and paid plans can return `null` and retain their billing terms.

At zero, new work returns HTTP 402. Results and account controls stay accessible. Work already in flight can finish without creating a negative balance or automatic charge. Check the balance before launching more jobs.

## Implement sign-in over HTTP

If you are building a client without Node.js, use the same browser-approved device flow. Run it on the developer's trusted machine. These are **session** routes on `https://api.zomma.computer`, outside the product API prefix. Use HTTPS, disable redirects for authenticated requests and keep secrets out of logs.

1. Send `POST /auth/device/start` with `{}`. Save `deviceCode` privately. Show only `verificationUriComplete` (or `verificationUri`) and `userCode` to the requester. Explain that approving lets this client create a workspace and API keys.
2. After `intervalSeconds`, send `POST /auth/device/exchange` with `{"deviceCode":"<private device code>","createDeveloperWorkspace":true}`. For an existing workspace only, omit the creation field. While `status` is `pending`, honor the newest interval and `expiresAt`. Stop on denial or expiration. On `approved`, hold `accessToken` in memory for the remaining setup. Never give a model this response.
3. Use that session as an Authorization bearer for `GET /api/auth/orgs`. If multiple workspaces match, ask which to use. Select an existing membership with `POST /api/auth/switch-org` and `{"org_id":"<selected id>"}`. Use the returned session for subsequent calls. Check `GET /api/personal-access` for `orgId`, `enabled`, `canConfigure` and `apiBaseUrl`. Only an authorized admin may change team access with `PATCH /api/personal-access` and `{"enabled":true}`.
4. Submit `POST /api/personal-access/keys` with `{"name":"Orders integration setup"}` using the session. Put the returned `secret` directly into private storage. Use this personal key at `apiBaseUrl` for [connection discovery](https://docs.zommalabs.com/connect). With an existing connection, verify the account and available versions before proceeding.
5. With the authorized **admin session**, send a second `POST /api/personal-access/keys` for the app. Replace the connection ID and action with the verified values.

```json
{
  "name": "Orders backend",
  "portalGrant": {
    "portal_id": "<verified portal ID>",
    "actions": [{ "name": "get_order", "version": 1 }],
    "allow_ask": false
  }
}
```

Save this `secret` directly to the backend's private configuration. Verify it on the connection's `openapi.json` or MCP `tools/list`. A free-form agent can use `"actions": []` and `"allow_ask": true` with explicit authorization.

Key creation returns a secret once. If a response is lost, check the signed-in key list and reconcile the unique name, owner and workspace before creating a replacement. Revoke only the identified unused key with `DELETE /api/personal-access/keys/{id}`. Discard the temporary session after setup. Use the verified API keys for subsequent calls.
