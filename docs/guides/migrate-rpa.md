# Migrate a UiPath workflow to a verified action

Start by writing down which business outcome the existing automation guarantees. Keep the current process in place until a read-only comparison agrees with known examples.

## Inventory the old workflow

If [UiPath Orchestrator's API](https://docs.uipath.com/orchestrator/automation-cloud/latest/api-guide/introduction) already exposes the operation you need, calling that job can be the simplest integration. For a workflow you are replacing, collect its input fields, exception queue, evidence and retry policy. Do not copy passwords, session state or private customer examples into the definition.

For receiving, preserve the purchase order number, quantities and receipt references. A missing order is an exception. A genuine zero is a successful result.

## Run a read-only comparison

In [the public repo](https://github.com/zomma-dev/zomma-mcp), run this local test with Node.js 22 or later.

```bash
node cli.mjs demo PO-417
node cli.mjs demo PO-419
```

Expect 3 and 0 outstanding, respectively. Run `node cli.mjs demo PO-000` and confirm invalid input fails. Replace the samples with approved, labeled examples on a [private test copy](https://docs.zommalabs.com/evaluations).

## Cut over one outcome

1. [Define a single action](https://docs.zommalabs.com/actions) with the exception policy. Compare proposed results with the existing bot. Keep one writer for each record.
2. Include duplicates, partial entries, changed permissions and ambiguous matches. Check output fields and the proof a reviewer would use.
3. Give the new backend a scoped app key. Track request IDs and task IDs. Before enabling writes, rehearse [recovery after a timeout](https://docs.zommalabs.com/guides/prevent-duplicate-submissions).
4. If outcomes diverge, pause new work, reconcile pending changes and route subsequent work to the original process. Use the discrepancy as a regression case.
