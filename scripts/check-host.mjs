import assert from "node:assert/strict"
import { pages, origin, searchHeader } from "../site/pages.mjs"
const host = process.env.DOCS_HOST || origin
const checks = []
for (const page of pages) {
  for (const [url, accept, mime] of [
    [page.url, "text/html", "text/html"],
    [page.url, "text/markdown", "text/markdown"],
    ["/" + page.key + ".md", "*/*", "text/markdown"],
  ]) {
    checks.push(async () => {
      const res = await fetch(host + url, { redirect: "error", headers: { Accept: accept } })
      assert.equal(res.status, 200, url)
      assert.ok(
        res.headers.get("content-type")?.startsWith(mime),
        url + " asked for " + accept + ", received " + res.headers.get("content-type"),
      )
      const text = await res.text()
      if (mime === "text/html") assert.ok(text.includes('rel="canonical" href="' + origin + page.url + '"'))
      else assert.ok(text.startsWith(searchHeader + "# " + page.title), "Unexpected Markdown for " + page.key)
    })
  }
}
for (const path of [
  "/robots.txt",
  "/search.js",
  "/sitemap.xml",
  "/openapi.json",
  "/api/v1/openapi.json",
  "/llms.txt",
  "/llms-full.txt",
  "/SKILL.md",
  "/AGENTS.md",
  "/tools.json",
  "/.well-known/api-catalog",
  "/.well-known/apis.json",
  "/.well-known/skills/index.json",
  "/.well-known/skills/zomma/SKILL.md",
  "/zomma.py",
  "/zomma.mjs",
  "/mcp.d.mts",
  "/order.py",
  "/order_mcp.py",
  "/order.mjs",
  "/order-mcp.mjs",
  "/order-mcp.mts",
  "/order-starter.zip",
  "/examples/equipment.json",
  "/examples/checklist.py",
  "/examples/checklist_mcp.py",
  "/zomma-portals-1.0.2.tgz",
  "/social.png",
]) {
  checks.push(async () => {
    const res = await fetch(host + path, { redirect: "error" })
    assert.equal(res.status, 200, path)
    assert.ok(!res.headers.get("content-type").includes("text/html"))
    if (path === "/.well-known/api-catalog") {
      assert.ok(res.headers.get("content-type")?.startsWith("application/linkset+json"))
      const catalog = await res.json()
      assert.deepEqual(
        catalog.linkset.map((x) => x["service-desc"][0].href),
        [origin + "/api/v1/openapi.json", origin + "/openapi.json"],
      )
    } else if (path.endsWith(".json")) await res.json()
    else assert.ok((await res.arrayBuffer()).byteLength > 40)
  })
}
checks.push(async () => {
  const res = await fetch(host + "/api/v1/openapi.json", { method: "HEAD" })
  assert.equal(res.status, 200)
  assert.ok(res.headers.get("content-type")?.includes("application/json"))
})
for (const [term, url] of [
  ["get_task", "/reference/tools#get_task"],
  ["how do I connect my own 1Password vault", "/authentication.md"],
  ["Rippling onboarding checklist", "/guides/rippling.md"],
]) {
  checks.push(async () => {
    const res = await fetch(host + "/.well-known/search?q=" + encodeURIComponent(term), { redirect: "error" })
    assert.equal(res.status, 200)
    assert.ok(res.headers.get("content-type")?.startsWith("text/markdown"))
    assert.ok((await res.text()).includes(origin + url), "Missing search result for " + term)
  })
}
for (let i = 0; i < checks.length; i += 6) await Promise.all(checks.slice(i, i + 6).map((fn) => fn()))
console.log(`${checks.length} public responses verified at ${host}`)
