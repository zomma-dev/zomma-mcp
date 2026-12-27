import json
from pathlib import Path
import sys
import subprocess
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "examples"))
from checklist import lookup, practice
from zomma import Zomma, ZommaError


class Practice:
    """Supply a portal schema derived from the same template a developer downloads."""
    path = Zomma.sandbox().portal("practice").path

    def __init__(self, task):
        self.task = task
        path = Path(__file__).resolve().parents[1] / "examples" / "equipment.json"
        self.action = json.loads(path.read_text())["template"][0]

    def schema(self):
        def fields(key):
            return {"properties": {f["name"]: {"type": f["type"]} for f in self.action[key]}}
        schema = {"properties": {"input": fields("inputs")}}
        path = "/api/v1/portals/practice/actions/{name}/v{version}".format(**self.action)
        return {"paths": {path: {"post": {
            "x-effect": self.action["effect"], "x-result-schema": fields("outputs"),
            "requestBody": {"content": {"application/json": {"schema": schema}}},
        }}}}

    def run(self, action, version, inputs, *, request_id):
        if self.action["effect"] != "read" or len(self.action["inputs"]) != 1:
            raise AssertionError("Cannot start work on an incompatible connection.")
        return {"id": "pt_test"}

    def wait(self, receipt):
        if isinstance(self.task, Exception):
            raise self.task
        return self.task


class Checklist(unittest.TestCase):
    def test_missing_access_is_never_pending(self):
        self.assertIs(practice("W-101")["completed"], True)
        self.assertIs(practice("W-102")["completed"], False)
        for worker in ("W-103", "W-000"):
            self.assertIsNone(practice(worker)["completed"])
        for task in [
            {"state": "needs_login"}, {"state": "blocked"}, {"state": "succeeded"},
            {"state": "succeeded", "result": {"worker_id": "W-103", "status": "pending", "source_ref": " "}},
            {"state": "succeeded", "result": {"status": "unknown", "source_ref": "EQ-70"}},
            ZommaError(403, "access denied", "read-1"),
        ]:
            self.assertIsNone(lookup(Practice(task), "W-103", "read-1")["completed"])

    def test_workspace_is_explicit_and_never_falls_back_to_fictional_records(self):
        examples = Path(__file__).resolve().parents[1] / "examples"
        for script in ("checklist.py", "checklist_mcp.py"):
            cmd = [sys.executable, str(examples / script), "W-101"]
            env = {"ZOMMA_API_KEY": "private-key-marker", "ZOMMA_API_URL": "https://docs.zommalabs.com/api/v1",
                   "ZOMMA_REQUEST_ID": "read-1", "PORTAL_ID": "portal_orchard"}
            demo = subprocess.run(cmd, text=True, capture_output=True, env=env)
            self.assertEqual(demo.returncode, 0)
            self.assertIs(json.loads(demo.stdout)["completed"], True)
            del env["PORTAL_ID"]
            real = subprocess.run(cmd + ["--workspace"], text=True, capture_output=True, env=env)
            self.assertEqual(real.returncode, 2)
            self.assertIsNone(json.loads(real.stdout)["completed"])
            self.assertNotIn("private-key-marker", real.stderr + real.stdout)
            self.assertIn("PORTAL_ID", real.stderr)

    def test_contract_and_evidence(self):
        portal = Practice({"state": "succeeded", "result": {"worker_id": "W-102", "status": "pending", "source_ref": "EQ-702"}})
        self.assertEqual(lookup(portal, "W-102", "read-2"), practice("W-102"))
        other = lookup(portal, "W-101", "read-other")
        self.assertIsNone(other["completed"])
        self.assertIsNone(other["source_ref"])
        portal.action["effect"] = "write"
        self.assertIsNone(lookup(portal, "W-102", "read-2")["completed"])
        portal.action["effect"] = "read"
        portal.action["inputs"].append({"name": "extra", "type": "string"})
        self.assertIsNone(lookup(portal, "W-102", "read-2")["completed"])
