# Check a purchase order with Zomma

Look up a fictional order and check the receipt ledger. These files call a public, read-only sandbox over the internet. You don't need a key, browser or supplier login.

[Download the starter](https://docs.zommalabs.com/order-starter.zip) · [API quickstart](https://docs.zommalabs.com/quickstart) · [MCP setup](https://docs.zommalabs.com/mcp) · [Instructions for coding agents](https://docs.zommalabs.com/agent-quickstart.md)

## Run one file

Open the extracted `zomma-orders` folder or the `examples` folder in a checkout. Choose one command.

| Client | Command | Requirement |
| --- | --- | --- |
| Python REST | `python3 order.py PO-417` | Python 3.10+ |
| TypeScript MCP | `node order-mcp.mts PO-417` | Node.js 24+ |
| Node.js REST | `node order.mjs PO-417` | Node.js 22+ |
| Node.js MCP | `node order-mcp.mjs PO-417` | Node.js 22+ |
| Python MCP | `python3 order_mcp.py PO-417` | In a virtual environment, install `python3 -m pip install 'mcp>=1.25,<2'` |

Demo mode only accepts the four fictional IDs in the table, even when your environment has a workspace key. For a real order, pass its ID followed by `--workspace`. Missing settings stop the lookup.

The task ID goes to standard error. The result is JSON on standard output. For PO-417, the ledger contains 69 units on receipt R-101. Subtract 69 from 72 to get **3 units due**.

| Input | Expected result |
| --- | --- |
| `PO-417` | 3 outstanding |
| `PO-418` | 30 outstanding and no receipts |
| `PO-419` | 0 outstanding, fully received |
| `PO-000` | Invalid input. A nonzero exit or validation error means the balance is unknown. |

## Integrate it

For a Python backend, import `lookup` from `order.py`. For a TypeScript tool, import `lookup` from `order-mcp.mts`. Supply the client, order ID and a request ID. Check that the returned task and order IDs match the request and keep the ledger check. Some custom workspace actions omit the order ID. Request it as an output if you need to verify the matched record. Only return a balance from a successful task and keep a real zero distinct from a failed lookup.

## Connect a real account

Give the account owner [WORKSPACE.md](https://docs.zommalabs.com/WORKSPACE.md), included in the download. Keep its configuration blank in your project.

1. Ask an admin to select or connect the supplier in **Manage connections**. If a login is needed, open the returned `login_setup_url`. The admin can choose **Enter login** for the private form or **Use a saved login** for a 1Password account. The [credential guide](https://docs.zommalabs.com/authentication) covers connecting your own vault.
2. Choose **Copy setup for agent**. Use the exact `ZOMMA_API_URL` and `PORTAL_ID` from that connection. Set `ZOMMA_API_KEY` in server-side secret storage. Keep passwords and keys out of files and chat.
3. Verify the connection permits `get_order` v1 and compare its schema with this example. If it differs, adapt the code before using it. Persist a fresh `ZOMMA_REQUEST_ID` for each new operation and reuse it only for an identical retry.
4. Pass an authorized order ID and append `--workspace` to the command. Without that flag the scripts use the public fixture, even when credentials exist. Never supply a private ID to the fixture.

The demo verifies client behavior with fictional data. A successful workspace test still requires an enabled account, a permitted action and a known result to compare.

## Build a different read-only action

[Check an onboarding step](https://docs.zommalabs.com/guides/rippling) in a fictional [practice portal](https://docs.zommalabs.com/examples/onboarding.html). The [Python client example](https://docs.zommalabs.com/examples/checklist.py) uses local records by default. Run `python3 checklist.py W-101` for a complete item, `W-102` for a pending item and `W-103` for restricted access. Only the pending item returns `completed: false`. Unknowns return `completed: null` and exit 2.

For MCP, use [checklist_mcp.py](https://docs.zommalabs.com/examples/checklist_mcp.py) with the same two files. Its workspace mode uses the official Python MCP SDK. The [MCP test](https://github.com/zomma-dev/zomma-mcp/blob/main/tests/test_checklist_mcp.py) exercises the calls with a local session.

[The example definition](https://docs.zommalabs.com/examples/equipment.json) specifies one read-only action that accepts a worker ID. The guide covers checking its schema and testing it with a workspace key. No real HR account is involved.

## Reusable task definitions

[Receiving](receiving.json) defines an order lookup and a delivery posting. [Court documents](court.json) defines docket and document work. Review and adapt them to the intended application. They describe outcomes and data fields, never login grants. Mapping a definition and invoking it are separate operations. [Inspect an action](https://docs.zommalabs.com/actions#inspect-the-definition).
