# Protect credentials and customer data

Keep the Zomma key in a backend secret store and the target application's login in a dedicated vault. The public sandbox uses fabricated data and cannot be used to test confidential records.

## Understand access

Personal keys use the owner's current permissions in one workspace. App keys narrow that access to one connection, selected action versions and tasks created with that key. Free-form requests require a separate grant and can change live records. Grant only the outcomes the app needs.

Zomma executes a job using the specialist's configured access. A read label describes intended behavior. For stronger limits, use a read-only account in the target application. Check the actual account, role and login origin during setup.

## Decide who manages the vault

| | Managed vault | Customer-owned 1Password |
| --- | --- | --- |
| Vault owner | Zomma | Your organization |
| Human setup | Enter a login on the private form | Connect a narrowly scoped service account and map an item |
| Zomma access | Zomma services can retrieve logins. Zomma's 1Password administrators have vault access. | Zomma can access items the service account permits. Your organization can limit or revoke that access. |
| Good starting point | A dedicated portal login when you lack a vault | A dedicated vault when your team needs to control access |

A customer-owned vault still grants Zomma access. The service account token is stored encrypted. Normal tool responses do not include raw passwords. Never place secrets in instructions, uploads, screenshots, public issues, reusable descriptions or example data. [Set up sign-in](https://docs.zommalabs.com/authentication).

## Rotate and revoke

1. Issue a replacement with the narrowest required versions. Test a read with the new key.
2. Reconcile in-flight work under the old app key. A new app key has a separate receipt scope.
3. Revoke the old key under **Settings → API access**. Revocation blocks future calls. Cancel outstanding jobs and schedules separately if they should stop.
4. Remove unnecessary specialist login grants and revoke any unneeded 1Password service account. If a portal credential was exposed, rotate it at the source.

## Separate customers

Use distinct workspaces for unrelated customers. Never route by domain alone. Bind an internal customer identifier to its authorized connection and key on your server. Refuse a request with an unknown binding. Review exported action descriptions for private content and keep customer records out of version control.

Before using regulated information, verify your organization's required agreements, deployment, model provider, retention and access controls. The examples use no protected health information. Nothing in a public demo establishes compliance for your deployment.

## Deployment and model keys

A Zomma API key authorizes a workspace. It is different from a model provider key. The portal API has no input for a provider secret or a private cloud deployment. If your organization requires its own model key or a particular region, confirm the deployment with your administrator before connecting sensitive systems.
