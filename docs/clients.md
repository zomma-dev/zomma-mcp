# Use Python, Node.js or the CLI

The public repository includes a Python module, a Node.js client with TypeScript declarations, an MCP client, a command-line tool and the sandbox. The runtime clients use the standard library. The public package is distributed directly by Zomma.

For a real portal, start with [sign-in and key setup](https://docs.zommalabs.com/setup). Run `zomma setup` from the intended project. The command handles both Python and Node.js projects.

## Run one command

With Node.js 22 or later, use the versioned package from this site. The demo creates a temporary local HTTP server, checks both protocols against the same receipt and closes it.

```bash
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.1.tgz zomma demo
```

Prefer to inspect the code first? [Read the source](https://github.com/zomma-dev/zomma-mcp) or download the [package](https://docs.zommalabs.com/zomma-portals-1.1.1.tgz) and [checksums](https://docs.zommalabs.com/SHA256SUMS).

## Python

Use Python 3.10 or later. Install the pinned wheel in your virtual environment. It has no runtime dependencies. The import is `from zomma import Zomma`.

```bash
python3 -m pip install https://github.com/zomma-dev/zomma-mcp/releases/download/v1.1.1/zomma_portals-1.1.1-py3-none-any.whl
```

Or save [zomma.py](https://docs.zommalabs.com/zomma.py) beside your script and run this example without installing anything. No API key is needed.

```bash
curl -fsSLO https://docs.zommalabs.com/zomma.py
curl -fsSLO https://docs.zommalabs.com/order.py
python3 order.py PO-417
```

```python
from uuid import uuid4
from zomma import Zomma

portal = Zomma.sandbox().portal("portal_orchard")
receipt = portal.run("get_order", 1, {"order_id": "PO-417"}, request_id=str(uuid4()))
task = portal.wait(receipt)
if task["state"] == "succeeded":
    print(task["result"]["remaining"])
```

For a workspace, use `Zomma()` with [environment variables](https://docs.zommalabs.com/authentication). Call `portal.actions()` before pinning a version. Python requires an explicit `request_id` for job submissions. Catch `ZommaError` to inspect `status`, `detail`, `retry_after` and `request_id`.

## Node.js and TypeScript

For a typed MCP integration, [run the TypeScript example](https://docs.zommalabs.com/mcp#run-a-client) with Node.js 24. It exports a reusable `lookup` function and checks partial, complete and invalid orders. For REST, the same Node.js client includes declarations.

Download [zomma.mjs](https://docs.zommalabs.com/zomma.mjs) and [zomma.d.mts](https://docs.zommalabs.com/zomma.d.mts) side by side, or install the package in your project.

```bash
npm install https://docs.zommalabs.com/zomma-portals-1.1.1.tgz
```

```js
import { sandbox } from "zomma-portals"

const portal = sandbox().portal("portal_orchard")
const receipt = await portal.run("get_order", 1, { order_id: "PO-417" })
const task = await portal.wait(receipt)
if (task.state === "succeeded") console.log(task.result.remaining)
```

For MCP, import `{ mcp }` from `"zomma-portals/mcp"`. The package includes TypeScript declarations for both clients. [Inspect a tool call](https://docs.zommalabs.com/mcp#inspect-the-calls).

For a workspace, import `zomma` and use `zomma().portal(process.env.PORTAL_ID)`. With a single-file download, import from `"./zomma.mjs"`. Save your own `requestId` before submissions that might need recovery. An `AbortSignal` on `wait` ends local polling only.

## Configure a project

Run `zomma init` from the intended project directory. Choose one client. The command adds a skill, a short repository instruction and a sandbox MCP configuration. It prints a snippet when a different file already exists and never writes a secret.

```bash [Codex]
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.1.tgz zomma init codex
```

```bash [Claude Code]
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.1.tgz zomma init claude
```

If you already have a Zomma skill, merge the printed changes into `.agents/skills/zomma/SKILL.md` for Codex or `.claude/skills/zomma/SKILL.md` for Claude Code. Review the generated files, then restart the client. To configure workspace access instead, load your [setup file](https://docs.zommalabs.com/setup#use-the-keys-without-printing-them) or set `ZOMMA_API_URL` from Settings, optionally `PORTAL_ID` for an app key, and append `--workspace` to the command. Supply `ZOMMA_API_KEY` to the host client through its environment. If both servers are installed, specify which one a task may use.

## Work from a terminal

With the package installed in your project, run `npx zomma --help`. These commands use real workspace access. The example assumes this key can run `get_order` v1. Choose a new operation ID for each read.

```bash
npx zomma actions
export ZOMMA_REQUEST_ID=order-read-417-202
printf '%s' '{"order_id":"PO-417"}' | npx zomma run get_order 1
npx zomma task "$TASK_ID"
```

Set `TASK_ID` to the returned `id` before the last command. The CLI also accepts a nonsecret instruction on stdin with `npx zomma ask` if the key permits it. Use `npx zomma portals` with a personal admin key.
