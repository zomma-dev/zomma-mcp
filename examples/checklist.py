"""python3 checklist.py W-101 [--workspace] · Fictional examples run offline."""
import argparse
import json
import os
from pathlib import Path
import sys

source = Path(__file__).resolve().parents[1] / "python"
if not Path(__file__).with_name("zomma.py").exists() and (source / "zomma.py").is_file():
    sys.path.insert(0, str(source))
from zomma import Zomma, ZommaError


def unknown(reason):
    return {"status": "unknown", "completed": None, "source_ref": None, "reason": reason}


def interpret(task, worker_id):
    """An explicit pending status with evidence is the only negative answer."""
    if task.get("state") != "succeeded":
        return unknown(task.get("state") or "missing_state")
    row = task.get("result")
    if not isinstance(row, dict) or row.get("status") not in ("complete", "pending"):
        return unknown("unverified")
    if not isinstance(worker_id, str) or not worker_id.strip() or row.get("worker_id") != worker_id:
        return unknown("worker_mismatch")
    ref = row.get("source_ref")
    if not isinstance(ref, str) or not ref.strip():
        return unknown("missing_source")
    return {"status": row["status"], "completed": row["status"] == "complete", "source_ref": ref}


def practice(worker_id):
    """Local task samples only. Never send worker identifiers to a public demo."""
    cases = {
        "W-101": {"state": "succeeded", "result": {"worker_id": "W-101", "status": "complete", "source_ref": "EQ-701"}},
        "W-102": {"state": "succeeded", "result": {"worker_id": "W-102", "status": "pending", "source_ref": "EQ-702"}},
        "W-103": {"state": "blocked"},
    }
    return interpret(cases.get(worker_id, {"state": "missing_record"}), worker_id)


def lookup(portal, worker_id, request_id):
    """Run the example contract only after verifying it on the selected connection."""
    path = "/api/v1" + portal.path + "/actions/check_equipment/v2"
    try:
        action = portal.schema()["paths"].get(path, {}).get("post", {})
        if action.get("x-effect") != "read":
            return unknown("read_action_unavailable")
        schema = action["requestBody"]["content"]["application/json"]["schema"]
        fields = schema["properties"]["input"]["properties"]
        output = action["x-result-schema"]["properties"]
        if (set(fields) != {"worker_id"} or fields["worker_id"]["type"] != "string"
                or any(output.get(k, {}).get("type") != "string" for k in ("worker_id", "status", "source_ref"))):
            return unknown("schema_mismatch")
        receipt = portal.run("check_equipment", 2, {"worker_id": worker_id}, request_id=request_id)
        print("Task", receipt["id"], file=sys.stderr, flush=True)
        return interpret(portal.wait(receipt), worker_id)
    except ZommaError as error:
        return unknown(f"http_{error.status}" if error.status else "network_error")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worker_id")
    parser.add_argument("--workspace", action="store_true", help="Call your configured check_equipment v2 action")
    args = parser.parse_args()
    if args.workspace:
        portal = Zomma().portal(os.environ["PORTAL_ID"])
        answer = lookup(portal, args.worker_id, os.environ["ZOMMA_REQUEST_ID"])
    else:
        answer = practice(args.worker_id)
    print(json.dumps(answer))
    if answer["completed"] is None:
        sys.exit(2)
