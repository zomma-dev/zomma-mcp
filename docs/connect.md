# Connect a portal

To connect a new portal, give Zomma its sign-in URL. A connection ties one account to a Zomma specialist, the agent that learns how to work in that application. Discovery checks what the account can do and proposes actions. A separate job builds a private test copy.

The [setup CLI](https://docs.zommalabs.com/setup) can create your workspace, make the connection and save your keys in one flow. For an existing workspace key, use the REST or MCP steps below.

## Start with a ready portal

Check the [ready portals](https://docs.zommalabs.com/portals) first, or call `list_ready_portals`. A listed `url` brings its actions with it. If the site needs no sign-in, the response has them under `actions` and there is nothing to map. No `map` or `eval` task starts.

## Check existing connections

Use a personal admin key. With REST, call `GET /portals` relative to `ZOMMA_API_URL`. With platform MCP, call `list_portals`. Open the matching connection and confirm the account and role. Two customers can use the same URL.

If the connection already exists, [inspect its actions](https://docs.zommalabs.com/actions). If you only have an app key, use the portal ID and [portal-specific schema](https://docs.zommalabs.com/reference/api) your admin provided.

## Connect a website

The minimum input is an HTTPS entry page. Omit query strings, fragments and sign-in tokens. Include the smallest useful context, such as which account and record type to look for. Replace the placeholder with your portal URL. The request starts real work.

```bash [cURL]
curl -fsS "$ZOMMA_API_URL/portals" \
  -H "Authorization: Bearer $ZOMMA_API_KEY" \
  -H "Idempotency-Key: $ZOMMA_REQUEST_ID" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://orders.example.com","context":"Seattle warehouse. Find purchase order lookups and receipt history. Read only."}'
```

```python [Python]
import os
from zomma import Zomma

api = Zomma()
connection = api.connect(
    url="https://orders.example.com",
    context="Seattle warehouse. Find purchase order lookups and receipt history. Read only.",
    request_id=os.environ["ZOMMA_REQUEST_ID"],
)
print(connection["id"], connection["web_url"])
if connection.get("login_setup_url"):
    print("If sign-in is needed, open", connection["login_setup_url"])
```

```js [Node.js]
import { zomma } from "./zomma.mjs"

const api = zomma()
const connection = await api.connect({
  url: "https://orders.example.com",
  context: "Seattle warehouse. Find purchase order lookups and receipt history. Read only.",
}, { requestId: process.env.ZOMMA_REQUEST_ID })
console.log(connection.id, connection.web_url)
if (connection.login_setup_url) console.log("If sign-in is needed, open", connection.login_setup_url)
```

```json [MCP]
{
  "name": "connect_portal",
  "arguments": {
    "url": "https://orders.example.com",
    "context": "Seattle warehouse. Find purchase order lookups and receipt history. Read only.",
    "request_id": "warehouse-setup-1"
  }
}
```

[Get the clients](https://docs.zommalabs.com/clients) and save a unique `ZOMMA_REQUEST_ID` before the first request. If you already have a dedicated specialist with the required login grants, supply its `specialist_id`. Omit this field to create one. Each specialist can have one connection.

## Read the response

| Field | How to use it |
| --- | --- |
| `id` | Store as `PORTAL_ID`. Keep your own customer-to-connection mapping. |
| `specialist_id` | Address the specialist's conversations, jobs and evaluations. |
| `web_url` | Open the signed-in connection to review status and create an app key. |
| `login_setup_url` | Give this page to the admin if [website sign-in](https://docs.zommalabs.com/authentication) is needed. |
| `map` | Track this discovery task until `ready`. Check its coverage, account and role. |
| `eval` | Track the private copy separately if you plan to use it. |
| `mcp_url`, `openapi_url` | Resolve these paths against the configured API origin. Each already includes `/api/v1`. |

A successful connection request does not mean discovery is complete. Poll `GET /portals/{portal_id}` or `get_portal` to check both receipts. You can use a verified action as soon as it is available. A blocked test copy does not invalidate that action.

## Connect an installed application

To connect a desktop app, install and sign in to Zomma Desktop on the authorized machine. Call `list_computers` or `GET /runtime-devices`. Choose an online computer with the application installed and available to this specialist. Supply `app_name` and `device_id` instead of a URL.

```json
{
  "app_name": "Inventory Manager",
  "device_id": "<id from list_computers>",
  "context": "Find the purchase-order report. Do not post a delivery."
}
```

For a complete Python example see [Windows applications](https://docs.zommalabs.com/guides/windows-to-python). A computer already held by another specialist can return 409. Never reassign another person's active computer to resolve a conflict.

## Use the web app

Open **Settings → API access → Manage connections**. Choose a website or desktop app, describe what you need and select **Connect portal**. For a practice system, choose **Try a sample** first. In both paths the same [actions](https://docs.zommalabs.com/actions), jobs and [private evaluations](https://docs.zommalabs.com/evaluations) are available to the authorized specialist.
