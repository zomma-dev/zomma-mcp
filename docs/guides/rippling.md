# Plan a Rippling integration

Start with [Rippling's REST API](https://developer.rippling.com/documentation/rest-api). Check the endpoint, fields and scopes for your actual account. Use Zomma only for an authorized step that must happen in the interface.

## Separate the two decisions

Suppose a healthcare company's onboarding service needs to confirm that a new hire completed a particular administrative step. The employee list and the completion evidence are separate requirements.

1. Check [API access](https://developer.rippling.com/documentation/rest-api/essentials/how-to-get-api-access) and [token permissions](https://developer.rippling.com/documentation/rest-api/essentials/api-tokens). If a supported endpoint or report supplies the evidence, use it.
2. If an administrator confirms the evidence exists only in the UI and approves automation, try a read-only account in a test tenant. Missing authorization must be resolved by the administrator.
3. Limit the return value to a status, observation time and record reference. Avoid unrelated employee information.

## Describe the outcome

Use [connect_portal](https://docs.zommalabs.com/connect) with the admin-approved entry page. Check the mapped role. If no existing action covers the task, submit this example as the instruction to [add_action](https://docs.zommalabs.com/actions).

```text
Given a synthetic employee reference and a checklist item, return its status, observed time and source reference. If the person is ambiguous, the item is hidden or no timestamp is available, report the gap. Never edit a profile or send a notification.
```

Inspect the generated schema. Zomma has no universal, preinstalled Rippling action with those fields. Availability depends on the account, the workflow and the evidence visible to the authorized user.

## Verify before rollout

Use a completed, pending and inaccessible test record. A missing field is not proof that someone failed to complete a task. Run these as private [regression cases](https://docs.zommalabs.com/guides/regression-tests). Keep sensitive data out of public demos.

For a credential-free integration exercise, [the order sandbox](https://docs.zommalabs.com/sandbox) models complete, partial and empty results with a fictional ledger. It cannot establish that a Rippling workflow is supported for your organization.
