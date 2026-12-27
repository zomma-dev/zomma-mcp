# Choose an API, browser tool or desktop workflow

Choose the simplest supported interface that can complete and verify the entire task. First check whether the vendor exposes the needed fields and actions for your account.

## Compare the options

| Approach | Use it when | Verify before committing |
| --- | --- | --- |
| Vendor API or export | The service provides the operation and permissions | Required fields, freshness, supported writes and access |
| [Playwright](https://playwright.dev/docs/intro) or [Stagehand](https://docs.stagehand.dev/) | Your team wants to own browser automation | Login lifecycle, browser hosting, change detection and recovery |
| [Cua](https://cua.ai/docs) or [Simular](https://www.simular.ai/) | You need computer interaction or a desktop for your own agent | Operating system, control interface, evidence and isolation |
| [UiPath](https://docs.uipath.com/orchestrator/automation-cloud/latest/api-guide/introduction) | Your organization already operates a robot or orchestrated process | Existing coverage, job monitoring, exception handling and ownership |
| Zomma | You want a versioned business task, a result and a way to test it against a private copy | Portal access, target role, output schema and the evidence your team needs |

## REST or MCP?

Use REST for a deployed service that already knows its input and output contracts. MCP helps an agent discover actions and decide which one fits a request. They use the same Zomma tasks. You can design through MCP and have the finished backend use HTTP.

Run `node cli.mjs demo PO-417` in the [public repository](https://github.com/zomma-dev/zomma-mcp). It checks the same fictional order over both protocols. Expect 72 ordered, 69 received and 3 due. Inspect the [HTTP call](https://docs.zommalabs.com/quickstart) and [MCP arguments](https://docs.zommalabs.com/mcp#inspect-the-calls).

## Test a hard case first

For a supplier, check an order with partial receipts, one with zero due, and a missing record. For an HR system, use a fictional employee and an approved read-only tenant. Include a permission error. If the first test can succeed without the source evidence, it is too weak to choose a tool.
