"""Exercise discovery and the MCP call sequence without a workspace."""
import json
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest

examples = Path(__file__).resolve().parents[1] / "examples"
sys.path.insert(0, str(examples))
from checklist_mcp import lookup


class Connection:
    def __init__(self, final):
        self.final = final
        self.submitted = False
        self.action = json.loads((examples / "equipment.json").read_text())["template"][0]
        self.action["tool"] = "{name}_v{version}".format(**self.action)

    async def list_tools(self):
        names = ["list_actions", self.action["tool"], "get_task"]
        return SimpleNamespace(tools=[SimpleNamespace(name=s) for s in names])

    async def call_tool(self, name, arguments):
        if name == "list_actions" and not arguments:
            result = {"actions": [self.action]}
        elif name == self.action["tool"] and self.action["effect"] == "read" and not self.submitted:
            if arguments != {"input": {"worker_id": "W-101"}, "request_id": "practice-1"}:
                raise ValueError("The connection requires a worker ID and a request ID.")
            self.submitted = True
            result = {"id": "pt_example", "state": "queued"}
        elif name == "get_task" and self.submitted and arguments == {"task_id": "pt_example"}:
            if self.final is None:
                return SimpleNamespace(isError=True, structuredContent={"status": 403})
            result = {"id": "pt_example", **self.final}
        else:
            raise ValueError("Unexpected tool call")
        return SimpleNamespace(isError=False, structuredContent=result)


class ChecklistMCP(unittest.IsolatedAsyncioTestCase):
    async def test_verified_and_unknown(self):
        for state, ref, completed in (("complete", "EQ-701", True), ("pending", "EQ-702", False),
                                      ("pending", "", None), ("unknown", "", None)):
            session = Connection({"state": "succeeded", "result": {"worker_id": "W-101", "status": state, "source_ref": ref}})
            answer = await lookup(session, "W-101", "practice-1")
            self.assertIs(answer["completed"], completed)
        for final in (None, {"state": "needs_login"}, {"state": "blocked"}, {"state": "uncertain"}):
            answer = await lookup(Connection(final), "W-101", "practice-1")
            self.assertIsNone(answer["completed"])
        for subject in ("W-102", "", None):
            other = Connection({"state": "succeeded", "result": {
                "worker_id": subject, "status": "complete", "source_ref": "EQ-702",
            }})
            result = await lookup(other, "W-101", "practice-1")
            self.assertIsNone(result["completed"])
            self.assertIsNone(result["source_ref"])
        denied = Connection(None)
        denied.action["effect"] = "write"
        self.assertIsNone((await lookup(denied, "W-101", "practice-1"))["completed"])
        self.assertFalse(denied.submitted)
