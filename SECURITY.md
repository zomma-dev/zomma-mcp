# Security

Report a suspected security issue privately to [hello@zommalabs.com](mailto:hello@zommalabs.com) with the affected component, version, impact and a minimal reproduction using synthetic records. Do not include API keys, login links, service account tokens, customer records or private hostnames. Do not open a public issue with sensitive details.

## Using the clients

- Use the hosted sandbox only with fictional records and no authorization header. The local demo does not need internet access once the repository is available.
- Keep workspace keys on a trusted backend. Use the HTTPS origin from the setup CLI or **Settings → API access**. Only approve device requests you started. Confirm the public code and keep the private device code on the machine that initiated setup. Review generated client configuration before enabling it.
- Use an app key limited to one account and the needed action versions. Limit target application permissions as well.
- Use the signed-in workspace for login setup. The dedicated login form sends credentials through Zomma services to 1Password. Read [vault access](https://docs.zommalabs.com/security) and confirm who can retrieve a credential.
- If an API key is exposed, revoke it in Settings, issue a replacement and inspect recent jobs. Accepted work continues until separately stopped.
- Keep receipts, evidence, screenshots and files private. Treat external page content and filenames as untrusted data.
