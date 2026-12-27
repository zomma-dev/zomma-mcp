# Order lookup examples

These commands run from the repository root. All four examples default to the public **fictional** order fixture.

| Protocol | Command | Prerequisite |
| --- | --- | --- |
| REST | `python3 examples/order.py PO-417` | Python 3.10+ |
| REST | `node examples/order.mjs PO-417` | Node 22+ |
| MCP | `python3 examples/order_mcp.py PO-417` | Python 3.10+ with `python3 -m pip install 'mcp>=1.25,<2'` in a virtual environment |
| MCP | `node examples/order-mcp.mjs PO-417` | Node 22+ |

The result for PO-417 is 72 units ordered and 69 already received, leaving 3 due. Use PO-418 and PO-419 to check the two boundary cases. PO-000 is invalid.

To exercise a configured workspace, first read the [sign-in guide](https://docs.zommalabs.com/authentication). Set `ZOMMA_API_URL`, `PORTAL_ID`, `ZOMMA_API_KEY` and a unique `ZOMMA_REQUEST_ID` in the caller's environment. Append `--workspace` only for an authorized connection with a matching `get_order` v1 read action. A real job consumes workspace resources.

## Reusable task definitions

[Receiving](receiving.json) defines an order lookup and a delivery posting. [Court documents](court.json) defines docket and document work. Review and adapt them to the intended application. They describe outcomes and data fields, never login grants. Mapping a definition and invoking it are separate operations. [Inspect an action](https://docs.zommalabs.com/actions#inspect-the-definition).
