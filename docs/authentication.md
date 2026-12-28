# Set up credentials

Your backend uses a Zomma key. The portal login stays in 1Password. A workspace admin connects the login privately, so your coding agent never needs your portal password.

[Sign up and create both keys with the CLI](https://docs.zommalabs.com/setup). Your coding agent can give you a browser link, start the connection and configure your backend without handling a password in chat. Use the manual steps below for an existing account or to share setup instructions with another developer.

## Give your agent the right settings

For a ready-to-share checklist with blank settings, use [WORKSPACE.md](https://docs.zommalabs.com/WORKSPACE.md). Both starter downloads include a copy.

Already connected? Open **Manage connections**, select the account and choose **Copy setup for agent**. Paste that text into your coding agent with the outcome you need. It includes the real API and MCP URLs, portal ID and schema link. It leaves out the key, customer site and account instructions.

If the button isn't available or you prefer to configure the app yourself, copy the **API base URL** from **Settings → API access** and the **Portal ID** from the connection. There is no workspace URL to construct from a company name. If a value is missing, leave it unset and use the [sandbox](https://docs.zommalabs.com/sandbox) explicitly. Never guess a host or send a key to the docs site.

```bash
# Server environment. Supply the values through your deployment's secret store.
ZOMMA_API_URL=
PORTAL_ID=
ZOMMA_API_KEY=
```

## Choose a key

| Goal | Credential | Where to get it |
| --- | --- | --- |
| Try a fictional order | None | [Sandbox](https://docs.zommalabs.com/sandbox) |
| Connect accounts, map actions or run evaluations | Personal key with the relevant permissions | `zomma setup` or **Settings → API access** |
| Call one customer's tools from a backend | App key pinned to one connection and selected action versions | `zomma setup --action name@version` or **Manage connections → select a connection → Create app key** |

New to Zomma? [Create a developer workspace](https://docs.zommalabs.com/setup) with API access and $50 in API credit, or use the [no-key demo](https://docs.zommalabs.com/quickstart).

For existing workspaces with API access disabled, an admin must enable it. For portal setup, use a workspace admin's personal key. Open **Settings → API access**, choose a name and expiration, then **Create key**. Save the secret once in your backend secret store. A key cannot issue another key or switch workspaces. If **Manage connections** is unavailable, [try the sandbox](https://docs.zommalabs.com/sandbox) while your workspace gets access.

Configure these variables outside source control.

| Variable | Value |
| --- | --- |
| `ZOMMA_API_URL` | The **API base URL** from setup or Settings, ending in `/api/v1` |
| `ZOMMA_API_KEY` | The personal or app key for this workspace |
| `PORTAL_ID` | The connection ID, needed when addressing one portal |

Use `Authorization: Bearer <key>` over HTTPS. For MCP, use the client's secret store or an environment variable reference. Do not paste the key into an agent chat, client bundle or URL.

## Sign in to a portal

If a specialist already has access, there is no extra step. Otherwise [connect the portal](https://docs.zommalabs.com/connect) and give a workspace admin the returned `login_setup_url`. This signed-in page opens the right connection. It confers no access by itself. If only `web_url` is present, open it and choose **Connect login**. The API does not issue an anonymous password form or accept login secrets.

### Enter a new login

1. Confirm the exact sign-in site. If the portal redirects to an identity provider, check its actual address and account.
2. Choose **Enter login** to open a private form. If another person owns the account, choose **Create secure link** and send the one-time link to that person privately. The recipient needs no Zomma account. Treat this link as sensitive. The default expiry is seven days.
3. Submit the credentials in the form and return to the open Zomma tab. The form saves the login in the workspace's connected 1Password vault and grants this specialist access. A Zomma-managed vault can be created where available.

### Use your own 1Password

You can connect your own vault or use a 1Password item already mapped by your admin. For an existing item, choose **Use a saved login** on the connection. Check both the account label and site before granting it to this specialist.

For a new vault, open **Settings → Integrations → 1Password → Connect your 1Password**. Create a [1Password service account](https://www.1password.dev/service-accounts/get-started) scoped to a dedicated vault. Give it **Read Items** and **Write Items** for saving new logins. Enter its token only in Settings, choose the item and map it to the sign-in site. Return to the connection to select it. You can also manage grants from the specialist's **Settings → Apps & logins**.

> Connecting a vault and granting a login are separate. Limit the vault itself to items Zomma is allowed to access. Review existing mappings before changing vault providers.

## Resume the same work

Read the latest task first. If it asks for access, use **Tell Zomma to retry sign-in** or answer that task with a nonsecret confirmation. A completed `needs_login` map needs a fresh `map_portal` request. If the admin already restarted discovery, follow that task instead. A separate test copy can also ask a question.

If a site asks for a human challenge, use the signed-in job page. Never send verification codes or session cookies through an API task.

## Who can read passwords?

Zomma's services can retrieve a granted login to sign in. Normal action and tool results do not return the password. In a managed vault, Zomma's 1Password administrators have vault access. With your own vault, your organization controls the service account and can revoke its access. Neither arrangement guarantees that only you can read the credential. See [security and revocation](https://docs.zommalabs.com/security).
