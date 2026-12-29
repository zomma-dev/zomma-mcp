import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { pages, groups, repo, origin, details, referenceMarkdown, searchHeader } from "../site/pages.mjs"
import { brand, render, slug } from "../site/render.mjs"

const read = (file) => readFileSync(file, "utf8")
const write = (path, text) => {
  mkdirSync(dirname("dist/" + path), { recursive: true })
  writeFileSync("dist/" + path, text)
}
rmSync("dist", { recursive: true, force: true })
cpSync("site/static", "dist", { recursive: true })
const notices = [
  "site/licenses/archivo.txt",
  "site/licenses/martian-mono.txt",
  "node_modules/lucide-static/LICENSE",
  "node_modules/simple-icons/LICENSE.md",
]
write("third-party-notices.txt", notices.map((f) => f + "\n\n" + read(f)).join("\n\n"))

const skill = read("skills/zomma/SKILL.md")
const skillDesc = skill
  .split("\n")
  .find((l) => l.startsWith("description: "))
  .slice(13)
const downloads = [
  "zomma.mjs",
  "zomma.d.mts",
  "mcp.mjs",
  "mcp.d.mts",
  "AGENTS.md",
  "WORKSPACE.md",
  "openapi.json",
  "tools.json",
  "examples/receiving.json",
  "examples/court.json",
  "examples/equipment.json",
  "examples/checklist.py",
  "examples/checklist_mcp.py",
]
for (const file of downloads) write(file, read(file))
write("SKILL.md", skill)
write("CLAUDE.md", read("AGENTS.md"))
write(".well-known/apis.json", read("apis.json"))
write("apis.json", read("apis.json"))
write(".well-known/skills/zomma/SKILL.md", skill)
write(
  ".well-known/skills/index.json",
  JSON.stringify({ skills: [{ name: "zomma", description: skillDesc, files: ["SKILL.md"] }] }),
)
const apiLinks = (route, title, schema, guide, tools) => ({
  anchor: origin + route,
  "service-desc": [{ href: origin + schema, type: "application/vnd.oai.openapi+json", title }],
  "service-doc": [{ href: origin + guide, type: "text/html" }],
  ...(tools
    ? { "service-meta": [{ href: origin + tools, type: "application/json", title: "MCP tools" }] }
    : {}),
})
write(
  ".well-known/api-catalog",
  JSON.stringify(
    {
      linkset: [
        apiLinks("/api/v1", "Fictional orders. No credentials.", "/api/v1/openapi.json", "/sandbox"),
        apiLinks(
          "/reference/api",
          "Enabled workspace. Use the host from setup or Settings.",
          "/openapi.json",
          "/reference/api",
          "/tools.json",
        ),
      ],
    },
    null,
    2,
  ) + "\n",
)
write("zomma.py", read("python/zomma.py"))
write("order.py", read("examples/order.py"))
for (const name of ["order.mjs", "order-mcp.mjs", "order-mcp.mts"])
  write(name, read("examples/" + name).replaceAll('from "../', 'from "./'))
write("order_mcp.py", read("examples/order_mcp.py"))
execFileSync("python3", ["scripts/starter.py"])

const header = `# Zomma

> Zomma gives developers and agents a REST API and MCP tools for work in web portals and installed desktop apps. The public read-only sandbox needs no key. Real jobs require an enabled workspace.

## Start here

- [Sign up and create API keys](${origin}/setup.md): give the user a browser sign-in link, connect the portal and save keys privately with the CLI. New workspaces start with $50 in API credit.
- [Agent quickstart](${origin}/agent-quickstart.md): build and verify an order lookup, then connect your account.
- [Integrate Rippling with Zomma agents](${origin}/guides/rippling.md): connect the account, set up a login and check an onboarding step. The optional [checklist starter](${origin}/checklist-starter.zip) tests REST and MCP offline with fictional data.
- [Order starter](${origin}/order-starter.zip): five runnable clients with a [README](${repo}/tree/main/examples). No secrets or account required.
- [Python REST example](${origin}/order.py) with [client](${origin}/zomma.py) and [TypeScript MCP example](${origin}/order-mcp.mts) with [setup](${origin}/mcp.md#run-a-client).
- [Search the docs](${origin}/.well-known/search?q=1Password): GET \`/.well-known/search?q={query}\` for Markdown results. Never submit private data or credentials.
- [Ready portals](${origin}/portals.md): websites Zomma already works with, with each action's fields. Agents can search them without a key: \`list_ready_portals\` at \`${origin}/api/v1/mcp\`, or GET \`/api/v1/ready-portals\`.
- [Skill](${origin}/SKILL.md): reusable instructions for coding agents.
- [Project instructions](${origin}/AGENTS.md): short repository snippet.
- [Workspace setup](${origin}/WORKSPACE.md): sign-in steps and blank configuration for both starters.
- [Public repository](${repo}): clients, examples, CLI, docs and local sandbox.
- [API catalog](${origin}/.well-known/api-catalog): discover the sandbox and workspace descriptions.
- [APIs.json](${origin}/.well-known/apis.json): provider metadata and service links.
- [Workspace OpenAPI](${origin}/openapi.json): reference snapshot. Use the workspace host from setup or Settings, never send keys here.
- [MCP schemas](${origin}/tools.json): platform tools and their input fields.
- [Sandbox OpenAPI](${origin}/api/v1/openapi.json): executable fictional purchase orders.
- [Full documentation](${origin}/llms-full.txt): all guides as Markdown.
`
const urls = new Map(pages.map((p) => [p.url, "/" + p.key + ".md"]))
const search = []
const docs = []
for (const page of pages) {
  const { key, raw, title, group, url, description } = page
  const entries = details(key)
  const copy = raw
    .replace(
      "<!-- interactive -->",
      "Run [the working HTTP example](/quickstart) or [connect a sandbox MCP client](/mcp). Verify the result for PO-417 is 3 units outstanding.",
    )
    .replace(/<!-- (operations|tools) -->/, () => referenceMarkdown(entries))
    .replace(/\]\((\/[^)]*)\)/g, (_, relative) => {
      const [path, fragment] = relative.split("#")
      return "](" + origin + (urls.get(path) ?? path) + (fragment ? "#" + fragment : "") + ")"
    })
    .replace(/^```(\w+) \[(.+)\]$/gm, "**$2**\n\n```$1")
  docs.push(copy.trim())
  write(key === "index" ? "pages/index.md" : key + ".md", searchHeader + copy)
  write("pages/" + key + ".html", render(page, entries))
  // Reference operations have their own stable anchors and schema summaries below.
  const sections = copy.split(/^(?=##+ )/m).slice(0, raw.split(/^(?=##+ )/m).length)
  for (const [number, section] of sections.entries()) {
    const [head, ...body] = section.trim().split("\n\n")
    const label = head.replace(/^#+ /, "")
    const paragraphs = body.filter((s) => s && !s.startsWith("```") && !s.startsWith("|"))
    const summary = paragraphs.length ? paragraphs.slice(0, 2).join("\n\n") : copy.split("\n\n")[1]
    search.push({
      title: number === 0 ? title : label,
      subtitle: page.group + " · " + page.label,
      url: number === 0 ? url : url + "#" + slug(label),
      summary,
      text: page.label + " " + body.join("\n\n"),
    })
  }
  for (const [name, items] of entries) {
    for (const item of items)
      search.push({
        title: item.method + " " + item.title,
        subtitle: name + " · " + item.text,
        url: url + "#" + item.id,
        summary: item.text,
        text: item.id + " " + item.text + " " + Object.keys(item.schema?.properties ?? {}).join(" "),
      })
  }
}
write("search.json", JSON.stringify(search))
write(
  "llms.txt",
  header +
    [...groups.map(([name]) => name), "Ready portals"]
      .map(
        (name) =>
          "\n## " +
          name +
          "\n\n" +
          pages
            .filter((p) => p.group === name)
            .map((p) => `- [${p.title}](${origin}/${p.key}.md): ${p.description}`)
            .join("\n") +
          "\n",
      )
      .join(""),
)
write("llms-full.txt", header + "\n" + docs.join("\n\n---\n\n") + "\n")
write(
  "sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    pages.map((p) => "  <url><loc>" + origin + p.url + "</loc></url>").join("\n") +
    "\n</urlset>\n",
)
write(
  "robots.txt",
  "User-agent: *\nAllow: /\nDisallow: /api/\nAllow: /api/v1/openapi.json\n\nSitemap: " +
    origin +
    "/sitemap.xml\n",
)
write(
  "404.html",
  `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex"><title>Page not found | Zomma Docs</title>
<link rel="icon" href="/favicon.png"><script src="/theme.js"></script>
<link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/styles.css">
</head><body>
<header><div class="top">${brand}</div></header>
<div class="layout"><main style="grid-column: 2"><article>
<h1>Page not found</h1>
<p>Try the <a href="/">docs home</a>, <a href="/agent-quickstart">agent quickstart</a> or <a href="/reference/api">API reference</a>.</p>
</article></main></div></body></html>`,
)

const tarball = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--pack-destination", "dist"], {
  encoding: "utf8",
}).trim()
write(
  "SHA256SUMS",
  [
    tarball,
    ...downloads,
    "zomma.py",
    "order.py",
    "order.mjs",
    "order-mcp.mjs",
    "order-mcp.mts",
    "order_mcp.py",
    "order-starter.zip",
    "checklist-starter.zip",
    "SKILL.md",
  ]
    .map(
      (file) =>
        createHash("sha256")
          .update(readFileSync("dist/" + file))
          .digest("hex") +
        "  " +
        file,
    )
    .join("\n") + "\n",
)
console.log(
  "Built " + pages.length + " HTML and Markdown pages, " + search.length + " search entries and " + tarball,
)
