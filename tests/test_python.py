import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
from zomma import Zomma, ZommaError
from examples.order import lookup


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
            self.assertEqual(done["result"]["order_id"], order)
            self.assertEqual(done["result"]["remaining"], balance)
        with self.assertRaises(ZommaError) as ctx:
            portal.run(name, 1, {"order_id": "PO-000"}, request_id="error-1")
        self.assertEqual(ctx.exception.status, 422)
        self.assertEqual(ctx.exception.request_id, "error-1")

    def test_order_example_rejects_mismatched_receipts(self):
        portal = Zomma.sandbox(self.url).portal("portal_orchard")
        self.assertEqual(lookup(portal, "PO-419", "read-complete")["remaining"], 0)
        wait = portal.wait

        def incomplete_ledger(receipt):
            task = wait(receipt)
            task["result"]["receipts"] = []
            return task

        with patch.object(portal, "wait", incomplete_ledger), self.assertRaises(ValueError):
            lookup(portal, "PO-417", "bad-ledger")
        with self.assertRaises(ZommaError) as ctx:
            lookup(portal, "PO-000", "missing-order")
        self.assertEqual(ctx.exception.status, 422)

    def test_wrong_task_or_order_cannot_supply_a_valid_balance(self):
        api = Zomma.sandbox(self.url)
        portal = api.portal("portal_orchard")
        receipt = portal.run("get_order", 1, {"order_id": "PO-419"}, request_id="complete")
        complete = portal.wait(receipt)
        with patch.object(api, "_request", return_value=complete), self.assertRaisesRegex(ValueError, "different task"):
            portal.task("pt_other")
        with patch.object(portal, "wait", return_value=complete), self.assertRaisesRegex(ValueError, "requested order"):
            lookup(portal, "PO-417", "different-order")

    def test_origin_and_ids(self):
        for base in ("http://host.example/api/v1", "https://docs.zommalabs.com/api/v1", "https://demo.example/api/v1?debug=true"):
            with self.assertRaises(ValueError):
                Zomma(base, "unused")
        with self.assertRaises(ValueError):
            Zomma.sandbox(self.url).portal("..")
        with self.assertRaises(ValueError):
            Zomma.sandbox("https://other.example/api/v1")
