# Connect a Zomma workspace

The public sandbox needs no key and accepts fictional orders only. The checklist demo runs offline. Real work requires an [enabled workspace](https://docs.zommalabs.com/authentication#choose-a-key) and permission to automate the target system.

## Set up through a coding agent

Follow [the setup guide](https://docs.zommalabs.com/setup.md) on a trusted machine. Run `npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.0.tgz zomma setup --url URL` with the approved portal. Sign in at the printed link and verify the code. Your agent repeats the command, checks discovery and pins the action with `--action name@version`. Keep the personal key outside the app. The CLI writes the app key to an ignored `.env.zomma`. Never paste these files into chat.

If your developer uses this method, you can skip manual key creation. A portal login or MFA challenge may still need you.

## For the account owner

1. In **Manage connections**, select the right account or connect the portal. If your developer gave you a `login_setup_url`, sign in to Zomma and open that link to go straight to the connection.
2. If prompted, choose **Enter login** for a private 1Password form or **Use a saved login** for an existing item. For your own vault, start in **Settings → Integrations → 1Password**. [See the steps and who can access a login](https://docs.zommalabs.com/authentication#use-your-own-1password).
3. Choose **Copy setup for agent** and give that text to your developer or coding agent. This includes the exact API and MCP URLs, portal ID and schema link. It contains no key or password.
4. Choose **Create app key** and allow only the action versions the backend needs. Save the key directly to the backend secret store. Never send a key, password, session cookie or verification code in chat.

## For the developer

Keep this template blank in source control. Configure the real values privately on the server.

```text
ZOMMA_API_URL=
PORTAL_ID=
ZOMMA_API_KEY=
ZOMMA_REQUEST_ID=
```

- Copy `ZOMMA_API_URL` and `PORTAL_ID` from **Copy setup for agent**. Never infer the host from a company name or use the public docs address for a workspace.
- Read `ZOMMA_API_KEY` from the backend secret store. Confirm the connection's OpenAPI schema or MCP tool list with this key. The order example expects `get_order` v1 and the checklist expects `check_equipment` v2. Adapt the code if the permitted action differs.
- Generate and persist a new `ZOMMA_REQUEST_ID` per operation. Reuse it only for an identical retry. Keep the returned task ID to [resume the same task](https://docs.zommalabs.com/tasks).
- For a permitted test record, append `--workspace` to the example command. Verify the identity and result against the source. Stop on missing access or an error. Never substitute a demo result.
