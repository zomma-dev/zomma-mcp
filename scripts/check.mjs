import { readFileSync, existsSync } from "node:fs"
import { execFileSync } from "node:child_process"
import assert from "node:assert/strict"
import SwaggerParser from "@apidevtools/swagger-parser"
import { pages, adapters, origin, details, searchHeader } from "../site/pages.mjs"
import { handle } from "../sandbox/index.mjs"
import search from "../api/search.js"

const get = (name) => readFileSync("dist/" + name, "utf8")
const links = new Map()
const check = (path, context) => {
  const url = new URL(path, new URL(context, origin))
  if (url.origin !== origin) return
  const file = url.pathname === "/index.md" ? "pages/index.md" : url.pathname.slice(1)
  if (links.has(url.pathname)) {
    if (url.hash)
      assert.ok(links.get(url.pathname).has(url.hash.slice(1)), "Missing anchor " + path + " on " + context)
    return
  }
  if (url.pathname === "/api/v1/openapi.json" || url.pathname === "/.well-known/search") return
  assert.ok(existsSync("dist/" + file), "Missing link " + path + " on " + context)
}
for (const p of pages) {
  const html = get("pages/" + p.key + ".html")
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  assert.equal(new Set(ids).size, ids.length, "Duplicate element ID on " + p.url)
  links.set(p.url, new Set(ids))
}
for (const p of pages) {
  const html = get("pages/" + p.key + ".html")
  const raw = get(p.key === "index" ? "pages/index.md" : p.key + ".md")
  assert.ok(raw.startsWith(searchHeader + "# " + p.title))
  assert.ok(!raw.includes("<!--"))
  assert.ok(!raw.includes("](/"), "Relative links in published Markdown at " + p.url)
  assert.ok(html.includes('rel="canonical" href="' + origin + p.url + '"'))
  assert.ok(html.includes("<h1>"))
  assert.ok(html.includes('name="agent:endpoint" content="' + origin + '/.well-known/search?q={query}"'))
  assert.ok(get("sitemap.xml").includes("<loc>" + origin + p.url + "</loc>"))
  for (const [, url] of html.matchAll(/ (?:href|src)="([^"]+)"/g)) check(url, p.url)
  for (const [, url] of raw.matchAll(/\]\(([^)]+)\)/g)) check(url, p.url)
  for (const [, language, example] of raw.matchAll(/^```(\w+)\n([\s\S]*?)\n```/gm)) {
    if (language === "json") JSON.parse(example)
    if (language === "python")
      execFileSync("python3", ["-c", 'import sys; compile(sys.stdin.read(), "example", "exec")'], {
        input: example,
      })
    if (language === "js")
      execFileSync(process.execPath, ["--input-type=module", "--check"], { input: example })
    if (language === "bash") execFileSync("bash", ["-n"], { input: example })
  }
}
// Only these fields are published.
for (const item of adapters) {
  assert.deepEqual(
    Object.keys(item),
    ["id", "name", "url", "category", "summary", "sign_in", "actions", "examples", "results"],
    item.id,
  )
  for (const action of item.actions) assert.ok(item.examples[action.name], item.id + " needs an example input")
  assert.ok(existsSync("dist/adapters/" + item.id + ".webp"), item.id + " needs a replay poster")
}
for (const row of JSON.parse(get("search.json"))) {
  check(row.url, "/")
  assert.ok(row.summary, row.title + " needs a summary")
  assert.ok(!row.summary.includes("](/"), "Relative search link for " + row.url)
}
function findDocs(method, q) {
  const result = {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value
    },
    end(text) {
      this.text = text
    },
  }
  search({ method, url: "/.well-known/search?q=" + encodeURIComponent(q) }, result)
  return result
}
for (const [query, path] of [
  ["get_task", "/reference/tools#get_task"],
  ["sign up and create API keys", "/setup"],
  ["get started without a portal URL", "/setup#get-started-without-a-portal-url"],
  ["can you integrate Rippling with Zomma agents for me?", "/guides/rippling"],
  ["get_workspace", "/reference/tools#get_workspace"],
  ["how do I connect my own 1Password vault", "/authentication#use-your-own-1password"],
  ["Rippling onboarding checklist", "/guides/rippling"],
  ["how do I make a new action", "/actions#add-a-repeatable-workflow"],
  ["new portal", "/connect"],
  ["create an adapter", "/connect"],
  ["FMCSA SAFER", "/adapters/fmcsa-safer"],
  ["screen a name against US sanctions", "/adapters/ofac-sanctions"],
  ["connect a desktop app", "/connect#connect-an-installed-application"],
  ["stateful", "/sessions"],
  ["fresh context each run", "/sessions"],
  ["upload examples for an evaluation", "/evaluations#upload-examples-to-a-private-evaluation"],
]) {
  const result = findDocs("GET", query)
  assert.equal(result.statusCode, 200)
  assert.ok(result.headers["Content-Type"].includes("text/markdown"))
  assert.ok(result.text.split("\n")[2].includes(origin + path), "Top result for " + query)
}
assert.equal(findDocs("HEAD", "get_task").text, undefined)
assert.equal(findDocs("GET", "").statusCode, 400)
assert.equal(findDocs("POST", "get_task").statusCode, 405)
assert.ok(!findDocs("GET", "<example-untrusted-query>").text.includes("<example-untrusted-query>"))
for (const file of ["llms.txt", "SKILL.md", "AGENTS.md", "CLAUDE.md", "WORKSPACE.md"]) {
  for (const [, url] of get(file).matchAll(/\]\(([^)]+)\)/g)) check(url, "/" + file)
}
// The setup template must never supply a credential or a guessed deployment address.
const setup = get("WORKSPACE.md").split("\n").filter((line) => /^[A-Z_]+=/.test(line))
assert.deepEqual(setup, ["ZOMMA_API_URL=", "PORTAL_ID=", "ZOMMA_API_KEY=", "ZOMMA_REQUEST_ID="])
execFileSync("python3", ["-c", `
from pathlib import Path
from zipfile import ZipFile
for name in ("order", "checklist"):
    with ZipFile("dist/" + name + "-starter.zip") as archive:
        [file] = [path for path in archive.namelist() if path.endswith("/WORKSPACE.md")]
        assert archive.read(file) == Path("dist/WORKSPACE.md").read_bytes()
`])
const index = JSON.parse(get(".well-known/skills/index.json"))
for (const skill of index.skills)
  for (const file of skill.files) {
    const full = get(".well-known/skills/" + skill.name + "/" + file)
    assert.equal(full, get("SKILL.md"))
    assert.ok(full.includes("description: " + skill.description + "\n"))
  }
const discovery = JSON.parse(get(".well-known/api-catalog"))
const directory = JSON.parse(get(".well-known/apis.json"))
assert.deepEqual(directory, JSON.parse(get("apis.json")))
assert.equal(directory.url, origin + "/.well-known/apis.json")
for (const property of directory.common) check(property.url, directory.url)
for (const service of directory.apis) {
  check(service.humanURL, directory.url)
  const spec = service.properties.find(({ type }) => type === "OpenAPI")
  assert.ok(discovery.linkset.some((link) => link["service-desc"][0].href === spec.url))
  for (const property of service.properties) {
    if (property.type === "MockMCPServer") {
      const res = await handle(
        new Request(property.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
        }),
      )
      assert.ok((await res.json()).result.tools.some((tool) => tool.name === "get_order_v1"))
    } else check(property.url, directory.url)
  }
}
for (const service of discovery.linkset) {
  for (const rel of ["service-doc", "service-desc", "service-meta"]) {
    for (const { href } of service[rel] ?? []) check(href, "/.well-known/api-catalog")
  }
}
const api = await SwaggerParser.validate("openapi.json")
const demo = await (await handle(new Request(origin + "/api/v1/openapi.json"))).json()
await SwaggerParser.validate(demo)
const catalog = details("reference/tools").flatMap(([, values]) => values)
assert.equal(new Set(catalog.map((t) => t.id)).size, catalog.length)
const operations = details("reference/api").flatMap(([, values]) => values)
const ids = Object.values(api.paths).flatMap((entry) => Object.values(entry).map((v) => v.operationId))
assert.deepEqual(new Set(operations.map((o) => o.id)), new Set(ids))
for (const { id } of catalog) assert.ok(links.get("/reference/tools").has(id))
for (const { id } of operations) assert.ok(links.get("/reference/api").has(id))
console.log(
  `Checked ${pages.length} pages, both OpenAPI contracts, ${ids.length} operations and ${catalog.length} tool schemas.`,
)
