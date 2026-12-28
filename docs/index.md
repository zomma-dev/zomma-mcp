# Turn a portal into an API

Run a task in a web portal or desktop app and get a verified result. Call Zomma from your backend over HTTP or from a coding agent over MCP.

[Set up a real workspace](https://docs.zommalabs.com/setup) with one browser sign-in. Your coding agent can create the keys, connect an account and start testing. A new workspace includes $50 in API credit.

## Try an order lookup

How many cartons are still due? Check a fictional order without an account or API key.

<!-- interactive -->

[Download the starter](https://docs.zommalabs.com/order-starter.zip) to run the same lookup in Python, Node.js or TypeScript. [View the code on GitHub](https://github.com/zomma-dev/zomma-mcp/tree/main/examples).

For a different workflow, [check a new hire’s equipment checklist](https://docs.zommalabs.com/guides/rippling). Try a fictional practice portal and distinguish a missing permission from a pending task.

## Give it to your agent

Paste this into a coding agent with internet access. It can test the integration before you give it access to a real system.

```text
Read https://docs.zommalabs.com/agent-quickstart.md. Use Zomma’s public sandbox to add an order lookup to my app. Reuse the starter’s lookup function. Test partial, complete and unknown orders against the receipt ledger. For real sign-in, link to its WORKSPACE.md unchanged. Leave configuration blank.
```

## Choose how to integrate

- [REST API](https://docs.zommalabs.com/quickstart) — use Python, TypeScript, Node.js or any HTTP client. Submit a versioned action and read its task until it finishes.
- [MCP server](https://docs.zommalabs.com/mcp) — let a coding agent discover available tools, check their inputs and call them directly.
- [Connect your software](https://docs.zommalabs.com/connect) — map one authorized account, add a missing workflow in plain English and give your app a key for that workflow.
- [Test a workflow](https://docs.zommalabs.com/evaluations) — turn examples and past failures into repeatable tests on a private copy.

## When to use Zomma

Use a vendor API when it supports the operation and access you need. Zomma covers work that still requires a screen, such as reconciling a receipt in a supplier portal, checking a document packet or running a report in an installed application.

A single action can open the app, find the record, check exceptions and return evidence. Your code asks for the outcome once. [See how an action works](https://docs.zommalabs.com/actions).

> The sandbox uses fictional orders and needs no account. Connecting a real portal requires permission and a workspace. [Set up access](https://docs.zommalabs.com/setup).
