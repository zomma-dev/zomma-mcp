// Refreshes the examples in adapters.json from the API's public list:
//   ZOMMA_API_URL=https://<workspace host>/api/v1 node scripts/adapters.mjs
import { writeFileSync } from "node:fs"

const base = process.env.ZOMMA_API_URL?.replace(/\/$/, "")
if (!base) throw new Error("Set ZOMMA_API_URL.")
const read = async (path) => {
  const response = await fetch(base + "/ready-portals" + path)
  if (!response.ok) throw new Error(response.status + " from " + path)
  return response.json()
}
// A few that each show a different kind of work, not every one there is.
const shown = ["fmcsa-safer", "uk-companies-house", "ofac-sanctions"]
const adapters = []
for (const id of shown) {
  // Named one by one, so a new field is never published by accident.
  const { name, url, category, summary, sign_in, actions, examples, results } = await read("/" + id)
  adapters.push({ id, name, url, category, summary, sign_in, actions, examples, results })
}
writeFileSync("adapters.json", JSON.stringify(adapters, null, 2) + "\n")
console.log(adapters.length + " adapters")
