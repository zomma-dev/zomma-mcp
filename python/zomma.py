"""Small synchronous Zomma client. Python 3.10+, standard library only."""
from __future__ import annotations

import json
import os
import time
from typing import Any
from urllib.error import HTTPError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

SANDBOX = "https://docs.zommalabs.com/api/v1"
ACTIVE = {"queued", "starting", "running"}


class ZommaError(Exception):
    def __init__(self, status: int | None, detail: Any, request_id: str | None, retry_after=0):
        super().__init__(f"Zomma HTTP {status}" if status else "No response. Check acceptance before retrying.")
        self.status = status
        self.detail = detail
        self.request_id = request_id
        self.retry_after = retry_after


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _id(value: str) -> str:
    if not isinstance(value, str) or not value or value in {".", ".."} or "/" in value or "\\" in value:
        raise ValueError("Supply a single ID.")
    return quote(value, safe="")


class Zomma:
    def __init__(self, base_url: str | None = None, api_key: str | None = None):
        self.base = (os.environ["ZOMMA_API_URL"] if base_url is None else base_url).rstrip("/")
        self._key = os.environ["ZOMMA_API_KEY"] if api_key is None else api_key
        host = urlsplit(self.base)
        if (host.scheme != "https" or not host.hostname or host.username is not None
                or host.hostname.rstrip(".") == "docs.zommalabs.com" or host.query or host.fragment
                or host.path != "/api/v1" or "\\" in self.base or not self._key.strip()):
            raise ValueError("Use the HTTPS API base from Settings → API access and a workspace key.")

    @classmethod
    def sandbox(cls, base_url: str = SANDBOX) -> Zomma:
        """Use synthetic orders only. Never load or send a workspace key."""
        host = urlsplit(base_url)
        if base_url != SANDBOX and not (host.scheme == "http" and host.hostname == "127.0.0.1"
                and host.port and base_url == f"http://127.0.0.1:{host.port}/api/v1"):
            raise ValueError("Use the hosted or local demo.")
        client = cls.__new__(cls)
        client.base, client._key = base_url, None
        return client

    def _request(self, path: str, body=None, request_id=None):
        headers = {"Accept": "application/json"}
        if self._key:
            headers["Authorization"] = "Bearer " + self._key
        data = None
        if body is not None:
            if not (isinstance(request_id, str) and 1 <= len(request_id) <= 128 and
                    all("!" <= c <= "~" for c in request_id)):
                raise ValueError("Set request_id to 1–128 printable ASCII characters without spaces.")
            headers.update({"Content-Type": "application/json", "Idempotency-Key": request_id})
            data = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
        req = Request(self.base + path, data=data, headers=headers)
        try:
            with build_opener(_NoRedirect).open(req, timeout=30) as response:
                return json.load(response)
        except HTTPError as exc:
            retry = exc.headers.get("Retry-After", "")
            with exc:
                try:
                    detail = json.load(exc)
                except ValueError:
                    detail = None
            raise ZommaError(exc.code, detail, request_id, int(retry) if retry.isdecimal() else 0) from None
        except (OSError, ValueError) as exc:
            raise ZommaError(None, None, request_id) from exc

    def workspace(self):
        """Read the current personal key's workspace, permissions and API credit."""
        return self._request("/me")

    def portals(self):
        return self._request("/portals")["portals"]

    def computers(self):
        return self._request("/runtime-devices")["devices"]

    def connect(self, *, request_id: str, **target):
        return self._request("/portals", target, request_id)

    def portal(self, portal_id: str) -> Portal:
        return Portal(self, portal_id)

    def evaluations(self, specialist_id: str) -> Evaluations:
        return Evaluations(self, specialist_id)


class Portal:
    def __init__(self, client: Zomma, portal_id: str):
        self.client = client
        self.id = portal_id
        self.path = "/portals/" + _id(portal_id)

    def info(self):
        return self.client._request(self.path)

    def schema(self):
        return self.client._request(self.path + "/openapi.json")

    def actions(self):
        return self.client._request(self.path + "/actions")["actions"]

    def template(self):
        return self.client._request(self.path + "/template")

    def map(self, *, request_id: str, template=None):
        return self.client._request(self.path + "/map", {} if template is None else {"template": template}, request_id)

    def add_action(self, instruction: str, *, request_id: str):
        return self.client._request(self.path + "/actions", {"instruction": instruction}, request_id)

    def ask(self, instruction: str, *, request_id: str, session_key=None, file_ids=None):
        body = {"instruction": instruction}
        if session_key is not None:
            body["session_key"] = session_key
        if file_ids is not None:
            body["file_ids"] = file_ids
        return self.client._request(self.path + "/ask", body, request_id)

    def run(self, action: str, version: int, inputs: dict, *, request_id: str, session_key=None, file_ids=None):
        if type(version) is not int or version < 1:
            raise ValueError("Supply a positive integer version.")
        body = {"input": inputs}
        if session_key is not None:
            body["session_key"] = session_key
        if file_ids is not None:
            body["file_ids"] = file_ids
        return self.client._request(self.path + "/actions/" + _id(action) + f"/v{version}", body, request_id)

    def task(self, task_id: str):
        data = self.client._request(self.path + "/tasks/" + _id(task_id))
        if data.get("id") != task_id:
            raise ValueError("The response belongs to a different task.")
        return data

    def wait(self, receipt: dict, *, interval: float = 3):
        """Stop at a result, question, review or other state that needs attention."""
        if "id" not in receipt and receipt.get("state") in {"uncertain", "failed"}:
            return receipt
        while True:
            try:
                task = self.task(receipt["id"])
            except ZommaError as exc:
                if exc.status != 429 or not exc.retry_after:
                    raise
                time.sleep(exc.retry_after)
                continue
            if task["state"] not in ACTIVE:
                return task
            time.sleep(interval)

    def answer(self, task_id: str, answer: str, *, request_id: str):
        return self.client._request(self.path + "/tasks/" + _id(task_id) + "/answer", {"answer": answer}, request_id)

    def cancel(self, task_id: str, *, request_id: str):
        return self.client._request(self.path + "/tasks/" + _id(task_id) + "/cancel", {}, request_id)

    def files(self, task_id: str):
        return self.client._request(self.path + "/tasks/" + _id(task_id) + "/files")["files"]

    def reset(self, session_key: str, *, request_id: str):
        return self.client._request(self.path + "/sessions/reset", {"session_key": session_key}, request_id)

    def change_evaluation(self, instruction: str, *, request_id: str, task_ids=None, file_ids=None):
        return self.client._request(self.path + "/eval", {
            "instruction": instruction, "task_ids": task_ids or [], "file_ids": file_ids or []}, request_id)

    def schedule_check(self, dataset_id: str, every: str, *, request_id: str):
        return self.client._request(self.path + "/eval/checks", {"dataset_id": dataset_id, "every": every}, request_id)


class Evaluations:
    def __init__(self, client: Zomma, specialist_id: str):
        self.client = client
        self.path = "/specialists/" + _id(specialist_id) + "/eval/agent"

    def list(self):
        return self.client._request(self.path)

    def cases(self, dataset_id: str, offset=0, limit=50):
        query = urlencode({"offset": offset, "limit": limit})
        return self.client._request(self.path + "/datasets/" + _id(dataset_id) + "/cases?" + query)

    def ever_failed(self, dataset_id: str):
        return self.client._request(self.path + "/datasets/" + _id(dataset_id) + "/regressions")

    def run(self, dataset_id: str, *, request_id: str, **selection):
        return self.client._request(self.path + "/runs", {"dataset_id": dataset_id, **selection}, request_id)

    def results(self, run_id: str):
        return self.client._request(self.path + "/runs/" + _id(run_id) + "/results")
