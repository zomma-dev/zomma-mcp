"""python3 -m pip install 'mcp>=1.25,<2' && python3 examples/order_mcp.py PO-417"""
import argparse
import asyncio
import json
import os
import sys
from urllib.parse import quote, urlsplit
from uuid import uuid4

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


async def lookup(server, headers, order_id, request_id):
    async with httpx.AsyncClient(headers=headers, follow_redirects=False) as http:
        async with streamable_http_client(server, http_client=http) as (read, write, _):
            async with ClientSession(read, write) as session:
                await session.initialize()
                catalog = await session.list_tools()
                if "get_order_v1" not in {t.name for t in catalog.tools}:
                    raise RuntimeError("This connection needs get_order v1.")

                async def call(name, arguments):
                    response = await session.call_tool(name, arguments=arguments)
                    if response.isError or not response.structuredContent:
                        raise RuntimeError(f"Inspect {name} before retrying the operation.")
                    return response.structuredContent

                task = await call("get_order_v1", {"input": {"order_id": order_id}, "request_id": request_id})
                print("Task", task["id"], task.get("job_url", ""), file=sys.stderr, flush=True)
                while task["state"] in ("queued", "starting", "running"):
                    if headers:
                        await asyncio.sleep(3)
                    task_id = task["id"]
                    task = await call("get_task", {"task_id": task_id})
                    if task.get("id") != task_id:
                        raise ValueError("The response belongs to a different task.")
                if task["state"] != "succeeded":
                    raise RuntimeError(f"Check task {task['id']} ({task['state']})")
                data = task["result"]
                if (task.get("sandbox") or "order_id" in data) and data.get("order_id") != order_id:
                    raise ValueError("The result does not match the requested order.")
                if (not all(type(data[k]) is int for k in ("ordered", "received", "remaining"))
                        or data["ordered"] - data["received"] != data["remaining"]
                        or not isinstance(data.get("receipts"), list)
                        or not all(isinstance(r, dict) and type(r.get("quantity")) is int for r in data["receipts"])
                        or sum(r["quantity"] for r in data["receipts"]) != data["received"]):
                    raise ValueError("Order totals do not reconcile.")
                return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("order_id", nargs="?", default="PO-417")
    parser.add_argument("--workspace", action="store_true")
    args = parser.parse_args()
    if args.workspace:
        base = os.environ["ZOMMA_API_URL"].rstrip("/")
        host = urlsplit(base)
        if (host.scheme != "https" or not host.hostname or host.hostname.rstrip(".") == "docs.zommalabs.com"
                or host.username is not None or host.path != "/api/v1" or host.query or host.fragment or "\\" in base):
            raise ValueError("Use your workspace API base.")
        portal_id = os.environ["PORTAL_ID"]
        if portal_id in ("", ".", "..") or "/" in portal_id or "\\" in portal_id:
            raise ValueError("Set PORTAL_ID to the connection ID.")
        headers = {"Authorization": "Bearer " + os.environ["ZOMMA_API_KEY"]}
        request_id = os.environ["ZOMMA_REQUEST_ID"]
    else:
        base, portal_id, headers = "https://docs.zommalabs.com/api/v1", "portal_orchard", {}
        request_id = str(uuid4())
    url = base + "/portals/" + quote(portal_id, safe="") + "/mcp"
    print(json.dumps(asyncio.run(lookup(url, headers, args.order_id, request_id)), indent=2))
