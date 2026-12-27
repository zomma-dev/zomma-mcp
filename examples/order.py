"""python3 examples/order.py PO-417 [--workspace]"""
import argparse
import json
import os
from pathlib import Path
import sys
from uuid import uuid4

# Also works when downloaded beside zomma.py.
source = Path(__file__).resolve().parents[1] / "python"
if not Path(__file__).with_name("zomma.py").exists() and (source / "zomma.py").is_file():
    sys.path.insert(0, str(source))
from zomma import Zomma, ZommaError


def lookup(portal, order_id: str, request_id: str) -> dict:
    receipt = portal.run("get_order", 1, {"order_id": order_id}, request_id=request_id)
    print("Task", receipt["id"], receipt.get("job_url", ""), file=sys.stderr, flush=True)
    task = portal.wait(receipt)
    if task["state"] != "succeeded":
        raise RuntimeError(f"{task['state']} — check task {task['id']}")
    row = task["result"]
    if (task.get("sandbox") or "order_id" in row) and row.get("order_id") != order_id:
        raise ValueError("The result does not match the requested order.")
    if (not all(type(row[k]) is int for k in ("ordered", "received", "remaining"))
            or row["ordered"] - row["received"] != row["remaining"]
            or not isinstance(row.get("receipts"), list)
            or not all(isinstance(r, dict) and type(r.get("quantity")) is int for r in row["receipts"])
            or sum(r["quantity"] for r in row["receipts"]) != row["received"]):
        raise ValueError("Order totals do not reconcile. Inspect the evidence.")
    return row


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("order_id", nargs="?", default="PO-417")
    parser.add_argument("--workspace", action="store_true", help="Use your configured workspace and get_order v1 app key")
    args = parser.parse_args()
    if args.workspace:
        portal = Zomma().portal(os.environ["PORTAL_ID"])
        request_id = os.environ["ZOMMA_REQUEST_ID"]
    else:
        portal = Zomma.sandbox().portal("portal_orchard")
        request_id = str(uuid4())
    try:
        print(json.dumps(lookup(portal, args.order_id, request_id), indent=2))
    except ZommaError as error:
        if error.status != 422:
            raise
        sys.exit("Invalid input (422). Check the order ID. The quantity is unknown.")
