import { sandbox, zomma } from "../zomma.mjs"

const client = sandbox()
const portal = client.portal("portal_orchard")
const receipt = await portal.run<{ remaining: number }>("get_order", 1, { order_id: "PO-417" })
const task = await portal.wait(receipt)
const remaining: number | undefined = task.result?.remaining
if (remaining === 0) console.log("Complete")
const workspace = zomma()
const { id, map } = await workspace.connect({ url: "https://orders.example.com" })
const discovery = await workspace.portal(id).wait(map)
if (discovery.state === "ready") console.log(await workspace.portal(id).actions())
