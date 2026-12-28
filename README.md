# Zomma API & MCP

[![Zomma. Turn a portal into an API. A verified order lookup over REST or MCP.](site/static/social.png)](https://docs.zommalabs.com)

**[Docs](https://docs.zommalabs.com) · [Agent quickstart](https://docs.zommalabs.com/agent-quickstart.md) · [Try the sandbox](https://docs.zommalabs.com/sandbox) · [OpenAPI](https://docs.zommalabs.com/openapi.json) · [MCP tools](https://docs.zommalabs.com/reference/tools)**

Zomma lets software call a workflow in a web portal or desktop app when the vendor API cannot do the whole job. Ask for one outcome, like the outstanding quantity on a purchase order. Your app gets a task ID, a structured result and evidence.

This repository contains the clients, CLI, agent skill, synthetic sandbox and source for [docs.zommalabs.com](https://docs.zommalabs.com). The hosted Zomma desktop service runs separately. You can try both protocols without an account or a real login.

**[Download the Python, Node.js and TypeScript starter](https://docs.zommalabs.com/order-starter.zip)** or try a [custom onboarding checklist](https://docs.zommalabs.com/guides/rippling) with complete, pending and access-restricted records.

## Set up a real integration

From a trusted project, run this with Node.js 22+ and Git. Replace the practice URL with your authorized portal and describe the result you need. The example starts real Zomma jobs against a fictional site.

```sh
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.0.tgz zomma setup \
  --url https://docs.zommalabs.com/examples/onboarding.html \
  --context "Read the equipment checklist by worker ID. No changes." --allow-ask
```

Open the printed link, confirm the code and run the same command again. A new verified user gets a workspace with $50 of API credit. The CLI creates a personal key outside the project and a verified app key in an ignored `.env.zomma`. It starts the portal agent, discovery and a private test copy.

`--allow-ask` permits free-form instructions, including writes. For a fixed workflow, omit it, then run setup with `--action name@version` once discovery finishes. [Setup guide](https://docs.zommalabs.com/setup) · [Private portal sign-in](https://docs.zommalabs.com/authentication)

## See it work

With Node.js 22 or later, run one command.

```sh
npx --yes --package=https://docs.zommalabs.com/zomma-portals-1.1.0.tgz zomma demo
```

Or run it from a checkout. No npm install, key or cloud desktop required.

```sh
git clone https://github.com/zomma-dev/zomma-mcp.git
cd zomma-mcp
node cli.mjs demo PO-417
```

```text
Orchard Supply · local sandbox · PO-417
72 ordered · 69 received · 3 outstanding
Verified the receipt ledger over REST and MCP. No workspace key used.
```

The demo starts a temporary loopback server, uses both clients and closes the server. Try `PO-418` for an empty ledger, `PO-419` for a fully received shipment or `PO-000` to test an error. All records are fictional. The fixture tests your integration code. It never opens a real portal.

## Give this to a coding agent

```text
Read https://docs.zommalabs.com/agent-quickstart.md. Add a Zomma order lookup to my app. Use the public sandbox and verify the outstanding quantity on PO-417 against its receipt ledger. Include a test for an order with zero outstanding. Keep real credentials out of the demo.
```

The [skill](skills/zomma/SKILL.md) and [short project instructions](AGENTS.md) are optional. To configure a project, run `node /path/to/zomma-mcp/cli.mjs init codex` or `init claude` from the intended project root. This creates the skill, instructions and MCP config. Existing files with different contents are left alone. Review the generated snippets and reload the client. [Setup details](https://docs.zommalabs.com/clients#configure-a-project).

## Pick a client

| I want to… | Start here |
| --- | --- |
| Use any HTTP client | [cURL and response](https://docs.zommalabs.com/quickstart) · [sandbox schema](https://docs.zommalabs.com/api/v1/openapi.json) |
| Integrate a Python backend | [Python module](python/zomma.py) · [working example](examples/order.py) |
| Integrate Node.js or TypeScript | [Node client](zomma.mjs) · [types](zomma.d.mts) · [working example](examples/order.mjs) |
| Give an agent a tool | [MCP setup](https://docs.zommalabs.com/mcp) · [Python](examples/order_mcp.py) · [Node.js](examples/order-mcp.mjs) |
| Connect a real system | [Credentials](https://docs.zommalabs.com/authentication) · [connect](https://docs.zommalabs.com/connect) · [define an action](https://docs.zommalabs.com/actions) |
| Verify a workflow after a change | [Private evaluations](https://docs.zommalabs.com/evaluations) · [regression guide](https://docs.zommalabs.com/guides/regression-tests) |

### Python

Install the Python 3.10+ client in your virtual environment.

```sh
python3 -m pip install https://github.com/zomma-dev/zomma-mcp/releases/download/v1.1.0/zomma_portals-1.1.0-py3-none-any.whl
```

Run `python3 examples/order.py PO-417` in the checkout, or place [zomma.py](python/zomma.py) beside your script. Requires Python 3.10 or later.

```python
from uuid import uuid4
from zomma import Zomma

orders = Zomma.sandbox().portal("portal_orchard")
receipt = orders.run("get_order", 1, {"order_id": "PO-417"}, request_id=str(uuid4()))
task = orders.wait(receipt)
if task["state"] == "succeeded":
    print(task["result"]["remaining"])  # 3
```

### Node.js and TypeScript

Run `node examples/order.mjs PO-417` or use the client in your backend.

```js
import { sandbox } from "./zomma.mjs"

const orders = sandbox().portal("portal_orchard")
const receipt = await orders.run("get_order", 1, { order_id: "PO-417" })
const task = await orders.wait(receipt)
if (task.state === "succeeded") console.log(task.result.remaining) // 3
```

### Remote MCP

Use this read-only sandbox URL in a Streamable HTTP client. No bearer key is needed.

```text
https://docs.zommalabs.com/api/v1/portals/portal_orchard/mcp
```

Discover tools, call `get_order_v1` and pass the returned `structuredContent.id` to `get_task` as `task_id`. A successful tool submission can still be a queued task. [Inspect both calls](https://docs.zommalabs.com/mcp#inspect-the-calls).

```json
{"name":"get_order_v1","arguments":{"input":{"order_id":"PO-417"},"request_id":"demo-417"}}
```

For a local client, `node cli.mjs serve` keeps the practice server available on `http://127.0.0.1:8787/api/v1/mcp`. Use `/api/v1/portals/portal_orchard/mcp` for named tools.

## Move to a workspace

Run [setup](https://docs.zommalabs.com/setup) or use **Settings → API access → Manage connections**. If the portal requires a login, give its owner the returned `login_setup_url`. [See the private sign-in steps](https://docs.zommalabs.com/authentication). Never send a password, cookie or 1Password token in a request or prompt.

1. Inspect `list_actions` or `GET /portals/{portal_id}/actions`. A missing workflow can be described in natural language with `add_action`. Check the design task and refresh the catalog.
2. Create an app key for just the connection and versions you need. Configure `ZOMMA_API_URL` (including `/api/v1`), `ZOMMA_API_KEY` and `PORTAL_ID` on the backend. Never send a workspace key to the docs domain.
3. Use `Zomma()` or `zomma()` in place of the sandbox client. The examples require `--workspace` and a saved `ZOMMA_REQUEST_ID` to run against real credentials. Only use them with the expected `get_order` v1 contract and an authorized record.
4. Save the operation ID and the submitted payload before the network call. Reuse both on a retry. On an uncertain write, inspect the source before sending anything else. [Task states and recovery](https://docs.zommalabs.com/tasks).

Use [OpenAPI](openapi.json) and [tools.json](tools.json) as public references. The signed-in schema and `tools/list` determine what a specific key can use. See [security guidance](SECURITY.md) before using sensitive data.

## Build and verify

Runtime clients have no npm dependencies. To rebuild the docs, use Node 22+, npm and Python 3.10+.

```sh
npm ci --ignore-scripts
npm run check
npx playwright install chromium
npm run test:browser
```

The browser tests intercept the docs origin with local files. They exercise the sandbox, navigation, keyboard search, copy actions, mobile layouts and accessibility without touching a workspace. [Contributing](CONTRIBUTING.md) explains the site, clients and checks.

[MIT license](LICENSE) · [Security](SECURITY.md) · [Developer documentation](https://docs.zommalabs.com)
