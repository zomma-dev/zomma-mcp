import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
from zomma import Zomma, ZommaError


class Integration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = subprocess.Popen(
            ["node", "--input-type=module", "-e",
             'import {start} from "./sandbox/http.mjs"; console.log((await start()).baseURL)'],
            stdout=subprocess.PIPE, text=True)
        cls.url = cls.server.stdout.readline().strip()

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait()
        cls.server.stdout.close()

    @patch.dict(os.environ, {"ZOMMA_API_KEY": "not-for-the-sandbox"})
    def test_lookup(self):
        api = Zomma.sandbox(self.url)
        portal = api.portal(api.portals()[0]["id"])
        name = portal.actions()[0]["name"]
        for order, balance in (("PO-417", 3), ("PO-418", 30), ("PO-419", 0)):
            task = portal.run(name, 1, {"order_id": order}, request_id="read-" + order)
            self.assertEqual(task["state"], "queued")
            done = portal.wait(task)
            self.assertEqual(done["state"], "succeeded")
            self.assertEqual(done["result"]["remaining"], balance)
        with self.assertRaises(ZommaError) as ctx:
            portal.run(name, 1, {"order_id": "PO-000"}, request_id="error-1")
        self.assertEqual(ctx.exception.status, 422)
        self.assertEqual(ctx.exception.request_id, "error-1")

    def test_origin_and_ids(self):
        for base in ("http://host.example/api/v1", "https://docs.zommalabs.com/api/v1", "https://demo.example/api/v1?debug=true"):
            with self.assertRaises(ValueError):
                Zomma(base, "unused")
        with self.assertRaises(ValueError):
            Zomma.sandbox(self.url).portal("..")
        with self.assertRaises(ValueError):
            Zomma.sandbox("https://other.example/api/v1")
