import { sandbox, zomma } from "../zomma.mjs"

const client = sandbox()
const portal = client.portal("portal_orchard")
const receipt = await portal.run<{ remaining: number }>("get_order", 1, { order_id: "PO-417" })
const task = await portal.wait(receipt)
const remaining: number | undefined = task.result?.remaining
if (remaining === 0) console.log("Complete")
const workspace = zomma()
const balance: number | undefined = (await workspace.workspace()).apiCredits?.remainingUsd
if (balance === 0) console.log("Out of API credit")
const { id, map } = await workspace.connect({ url: "https://orders.example.com" })
const discovery = await workspace.portal(id).wait(map)
if (discovery.state === "ready") console.log(await workspace.portal(id).actions())

import { mcp } from "zomma-portals/mcp"
import type { Receipt } from "zomma-portals"
const remote = await mcp({ sandbox: true, portalId: "portal_orchard" })
const { name } = (await remote.tools())[0]
const response = await remote.call<Receipt>(name, { input: { order_id: "PO-417" }, request_id: "sample" })
const taskId: string = response.id
console.log(taskId)
// @ts-expect-error No bearer on a sandbox connection.
await mcp({ sandbox: true, apiKey: "placeholder" })
