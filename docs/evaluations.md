# Test on a private copy

An evaluation runs a specialist against test records in a separate environment. Compare the outcome with expected answers before changing a real workflow. Use a personal key with evaluation access. The public order sandbox cannot run private evaluations.

## Check the build

When you connect an account, Zomma starts separate discovery and test-copy jobs. Check `eval.state` on the connection. If the build failed without a job ID, choose **Start test copy** or send `{}` to `POST /portals/{portal_id}/eval`. If it is `uncertain`, check the specialist's jobs first. A build can run trial cases and use workspace resources.

The web app shows the same environment, datasets, runs and scores under **Evaluate**. An environment is the copy. A dataset contains cases, inputs and expected outcomes. A run tests a specific selection.

## Upload examples to a private evaluation

Start with a few representative examples. Keep answers separate from the records the worker can see. For a text file, upload it with `POST /uploads` as multipart field `file`, then send the returned `upload_id` in `file_ids`. Each build accepts up to eight files of up to 10 MiB each.

```js
import { zomma } from "./zomma.mjs"

const api = zomma()
const portal = api.portal(process.env.PORTAL_ID)
const sample = new Blob(["PO-417: 72 ordered. Receipt R-101: 69 units."])
const id = await api.upload(sample, "sample.txt")
const build = await portal.changeEvaluation(
  "Create receipt tests. Vary duplicate references, partial delivery and zero balance. Keep answers out of the worker view.",
  { fileIds: [id], requestId: process.env.ZOMMA_REQUEST_ID }
)
console.log((await portal.wait(build)).state)
```

In MCP, call `upload_text` with `text`, then `change_evaluation` with `instruction`, `file_ids` and a unique `request_id`. Use HTTP for binary files. To revise the copy, submit a new instruction without an upload.

To preserve a failure from a real task, include its `task_ids` on the same connection. Supply the correct outcome separately. The earlier response is an observation that might be wrong. Reattach any required files. Review generated cases before running them.

## Supply an answer key

A newly built copy can have runnable cases with no expected answers. An agreement result of `{"agreed":0,"graded":0}` means no cases were graded. Never report that as zero percent or a passing run.

Inspect the current case IDs and outcome names. Include them with the correct decision, reason and source in the uploaded text. For example, suppose an existing private dataset calls a partial delivery `part_received`. Here are the arguments for two successive platform MCP calls.

```json
{
  "name": "upload_text",
  "arguments": {
    "text": "Synthetic key. PO-417 is part_received. Receipt R-101 accounts for 69 out of 72. Source is the fictional receiving ledger."
  }
}
```

```json
{
  "name": "change_evaluation",
  "arguments": {
    "portal_id": "<connection id>",
    "file_ids": ["<returned upload_id>"],
    "instruction": "Use this answer key to grade the existing case. Keep the decision, reason and source private. Preserve the visible record, case ID and scoring. Return the review link if needed.",
    "request_id": "receiving-answer-key-1"
  }
}
```

## Review a dataset revision

Read the resulting task with `get_task`. For an existing dataset, a successful change task can mean that a revision was **proposed**. Check its message and open the review link in the signed-in workspace. A workspace admin can inspect the differences and choose **Apply**. Until that approval, a new evaluation uses the current revision. Confirm the active dataset revision and its expected answers before running it. If a run already exists for that revision and selection, inspect it first.

## Inspect the cases

Use the specialist ID returned by the connection. Under `/specialists/{specialist_id}/eval/agent`, GET the base path to list datasets. GET `/datasets/{dataset_id}/cases` to see current IDs, expected outcomes, reasons and sources. An expected answer of `null` means the case is ungraded.

```python
import os
from zomma import Zomma

tests = Zomma().evaluations(os.environ["SPECIALIST_ID"])
dataset = os.environ["DATASET_ID"]
page = tests.cases(dataset, limit=5)
for case in page["cases"]:
    print(case["case_id"], case["expected"])
```

Continue with `next_offset` until it is null. If `dataset_revision` changes while paging, start over. For MCP use `list_evaluations` and `list_evaluation_cases`. On a portal-bound server the specialist is already selected.

## Run a small selection

Review the cases first. Set `CASE_ID` to a case from the dataset and submit a single test. Omitting both `case_ids` and `sample` runs the whole dataset. One specialist runs one evaluation at a time.

```python
import os
import time
from zomma import Zomma

tests = Zomma().evaluations(os.environ["SPECIALIST_ID"])
run = tests.run(os.environ["DATASET_ID"], case_ids=[os.environ["CASE_ID"]],
                request_id=os.environ["ZOMMA_REQUEST_ID"])
while True:
    report = tests.results(run["run_id"])
    if report["run"]["state"] not in ("queued", "running"):
        break
    time.sleep(5)
print(report["run"]["state"], report.get("agreement"), report.get("scoring_problem"))
```

The MCP calls are `run_evaluation` and `get_evaluation`. A completed run can contain errors. Check the scored cases, sources, agreement and scoring problems. Wait for the final state before comparing `agreement.agreed` with `agreement.graded`. Pending decisions can count toward the denominator while a run is in progress. Leave `procedure_version` out for the current procedure. A returned version of zero means there was no saved procedure yet. Do not request version zero.

## Recheck past failures

**Evaluate → dataset → Ever failed** includes wrong decisions, missing decisions and execution errors, even if the latest run passed. It groups them by dataset revision. Canceled runs are excluded. Use `ever_failed` to inspect this set. Replay a saved revision with `regression_revision` and, optionally, selected `case_ids`. [See the regression guide](https://docs.zommalabs.com/guides/regression-tests).

## Schedule checks

Use `schedule_evaluation` or `POST /portals/{portal_id}/eval/checks` with `{"dataset_id":"<dataset>","every":"24h"}` and a fresh request ID. The specialist compares graded outcomes and flags problems in Zomma. Manage or stop the schedule under **Work → Schedules**. Revoking the API key alone does not stop it.
