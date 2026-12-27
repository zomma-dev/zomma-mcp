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
    parser.add_argument("order_id", nargs="?")
    parser.add_argument("--workspace", action="store_true", help="Use your configured workspace and get_order v1 app key")
    args = parser.parse_args()
    if args.workspace:
        required = ("ZOMMA_API_URL", "PORTAL_ID", "ZOMMA_API_KEY", "ZOMMA_REQUEST_ID")
        missing = [key for key in required if not os.environ.get(key, "").strip()]
        if missing:
            sys.exit("Missing " + ", ".join(missing) + ". Choose Copy setup for agent on your connection. "
                     "Keep the app key in your backend. https://docs.zommalabs.com/authentication")
        if not args.order_id:
            parser.error("Supply an order ID for a workspace lookup.")
    elif args.order_id is None:
        args.order_id = "PO-417"
    elif args.order_id not in ("PO-417", "PO-418", "PO-419", "PO-000"):
        sys.exit("The public demo only accepts fictional orders. Try PO-417 or configure --workspace.")
    if args.workspace:
        try:
            portal = Zomma().portal(os.environ["PORTAL_ID"])
        except ValueError:
            sys.exit("Check the API address and portal ID under Copy setup for agent.")
        request_id = os.environ["ZOMMA_REQUEST_ID"]
    else:
        portal = Zomma.sandbox().portal("portal_orchard")
        request_id = str(uuid4())
    try:
        print(json.dumps(lookup(portal, args.order_id, request_id), indent=2))
    except ZommaError as error:
        if error.status == 422:
            sys.exit("Invalid input (422). Check the order ID. The quantity is unknown.")
        sys.exit(f"{error} Check the connection and task before retrying. The quantity is unknown.")
    except (ValueError, RuntimeError, KeyError, TypeError):
        sys.exit("Could not verify the order. Check the existing task and its evidence.")
