"""Run with checklist.py and zomma.py beside this file. Use --workspace for real MCP."""
import argparse
import asyncio
import json
import os
import sys
from urllib.parse import quote, urlsplit

from checklist import interpret, practice, unknown


async def lookup(session, worker_id, request_id):
    """Use an initialized, portal-bound MCP session. Never call the REST action."""
    async def call(name, arguments):
        reply = await session.call_tool(name, arguments=arguments)
        if reply.isError or not isinstance(reply.structuredContent, dict):
            return None
        return reply.structuredContent

    tools = await session.list_tools()
    if not {"list_actions", "check_equipment_v2", "get_task"} <= {t.name for t in tools.tools}:
        return unknown("missing_tool")
    catalog = await call("list_actions", {})
    if not catalog:
        return unknown("catalog_unavailable")
    action = next((row for row in catalog["actions"] if row["tool"] == "check_equipment_v2"), None)
    if not action or action["effect"] != "read":
        return unknown("read_action_unavailable")
    inputs = {f["name"]: f["type"] for f in action["inputs"]}
    outputs = {f["name"]: f["type"] for f in action["outputs"]}
    if (inputs != {"worker_id": "string"}
            or any(outputs.get(key) != "string" for key in ("worker_id", "status", "source_ref"))):
        return unknown("schema_mismatch")

    task = await call("check_equipment_v2", {"input": {"worker_id": worker_id}, "request_id": request_id})
    if not task:
        return unknown("submission_error")
    task_id = task["id"]
    print("Task", task_id, file=sys.stderr, flush=True)
    while task["state"] in ("queued", "starting", "running"):
        task = await call("get_task", {"task_id": task_id})
        if not task or task.get("id") != task_id:
            return unknown("task_unavailable")
        if task["state"] in ("queued", "starting", "running"):
            await asyncio.sleep(3)
    return interpret(task, worker_id)


async def workspace(worker_id):
    import httpx
    from mcp import ClientSession
    from mcp.client.streamable_http import streamable_http_client

    base = os.environ["ZOMMA_API_URL"].rstrip("/")
    host = urlsplit(base)
    if (host.scheme != "https" or not host.hostname or host.hostname.rstrip(".") == "docs.zommalabs.com"
            or host.username is not None or host.path != "/api/v1" or host.query or host.fragment or "\\" in base):
        raise ValueError("Use your workspace API base.")
    portal_id = os.environ["PORTAL_ID"]
    if portal_id in ("", ".", "..") or "/" in portal_id or "\\" in portal_id:
        raise ValueError("Set PORTAL_ID to the connection ID.")
    url = base + "/portals/" + quote(portal_id, safe="") + "/mcp"
    headers = {"Authorization": "Bearer " + os.environ["ZOMMA_API_KEY"]}
    async with httpx.AsyncClient(headers=headers, follow_redirects=False) as http:
        async with streamable_http_client(url, http_client=http) as (read, write, _):
            async with ClientSession(read, write) as session:
                await session.initialize()
                return await lookup(session, worker_id, os.environ["ZOMMA_REQUEST_ID"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worker_id")
    parser.add_argument("--workspace", action="store_true", help="Use the configured MCP connection")
    args = parser.parse_args()
    answer = asyncio.run(workspace(args.worker_id)) if args.workspace else practice(args.worker_id)
    print(json.dumps(answer))
    if answer["completed"] is None:
        sys.exit(2)
