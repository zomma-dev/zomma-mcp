import { readFileSync } from "node:fs"
import MarkdownIt from "markdown-it"
import { createHighlighter } from "shiki"
import { origin, pages, groups, repo, parameters, search } from "./pages.mjs"
import { orders, snippets } from "./demo.mjs"

const md = new MarkdownIt({ html: false, typographer: false })
const esc = md.utils.escapeHtml
const highlighter = await createHighlighter({
  themes: ["github-light", "github-dark-default"],
  langs: ["bash", "json", "python", "js", "toml"],
})
export const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[.’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
const icons = new Map()
function icon(name) {
  if (!icons.has(name)) {
    const dir = name === "github" ? "simple-icons" : "lucide-static"
    const svg = readFileSync("node_modules/" + dir + "/icons/" + name + ".svg", "utf8")
    icons.set(
      name,
      svg
        .slice(svg.indexOf("<svg"))
        .replace("<svg ", '<svg aria-hidden="true" ')
        .replace("<title>GitHub</title>", ""),
    )
  }
  return icons.get(name)
}
const link = (url, label, i) => `<a href="${url}">${i ? icon(i) : ""}${esc(label)}</a>`
const github = `<a class="github" href="${repo}" aria-label="Zomma on GitHub">${icon("github")}<span>GitHub</span></a>`
const languages = {
  bash: "Shell",
  python: "Python",
  js: "Node.js",
  json: "JSON",
  toml: "TOML",
  text: "Plain text",
}
const copy = `<button type="button" class="copy icon-button" aria-label="Copy code" title="Copy code">${icon("copy")}${icon("check")}</button>`
function highlight(code, lang) {
  if (lang === "text") return `<pre class="plain"><code>${esc(code)}</code></pre>`
  return highlighter.codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark-default" },
    defaultColor: false,
  })
}
function codeBlock(examples, id, demo = false) {
  const multi = examples.length > 1
  const header = multi
    ? `<div role="tablist" aria-label="Example language">${examples
        .map(
          ([label], i) =>
            `<button type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${esc(label)}</button>`,
        )
        .join("")}</div>`
    : `<span class="language">${examples[0][1] === "text" ? icon("bot") : icon("code-xml")}${esc(examples[0][0])}</span>`
  return `<div class="code-block${demo ? " playground-code" : ""}"><div class="code-head">${header}${copy}</div>${examples
    .map(
      ([label, lang, code], i) =>
        `<div class="panel" ${multi ? `role="tabpanel" aria-labelledby="${id}-t${i}" id="${id}-p${i}"${i ? " hidden" : ""}` : ""}>${highlight(code, lang)}${demo ? demoCaption(label) : ""}</div>`,
    )
    .join("")}</div>`
}
function demoCaption(label) {
  const tips = {
    cURL: 'This returns a task ID. <a href="/quickstart">Read the result →</a>',
    Python: 'Download <a href="/zomma.py" download>zomma.py</a> beside your script.',
    "Node.js": 'Download <a href="/zomma.mjs" download>zomma.mjs</a> beside your script.',
    MCP: 'Send as <code>tools/call</code> params. <a href="/mcp">Connect your client →</a>',
  }
  return '<div class="caption">' + tips[label] + "</div>"
}
function demoCard() {
  return `<div class="demo">
    <div class="demo-head"><div class="warehouse"><span class="box">${icon("package")}</span>
      <div><strong>Orchard Supply</strong><span>Practice portal</span></div></div>
      <label class="select-wrap"><span class="sr">Purchase order</span><select id="order">${Object.keys(
        orders,
      )
        .map((id) => `<option value="${id}">${id}</option>`)
        .join("")}</select>${icon("chevron-down")}</label></div>
    ${codeBlock(snippets(), "sample", true)}
    <div class="demo-actions"><span class="method"><b>POST</b><code>get_order</code><small>v1</small></span>
      <button type="button" class="primary" id="run">${icon("play")}<span>Run example</span></button></div>
    <div id="result" role="status" aria-live="polite"></div>
    <noscript>Enable JavaScript to run this example here, or use the <a href="/quickstart">terminal quickstart</a>.</noscript>
  </div>`
}
function heading(title) {
  const id = slug(title)
  return `<h2 id="${id}"><a href="#${id}">${esc(title)}</a></h2>`
}
function reference(entries) {
  const groups = entries
    .map(
      ([name, list]) => `<section class="operation-group">${heading(name)}
    ${list
      .map((item) => {
        const fields = parameters(item)
        return `<details id="${item.id}" class="op">
        <summary><span class="verb ${item.method.toLowerCase()}">${item.method}</span><code>${esc(item.title)}</code>${icon("chevron-down")}</summary>
        <div class="detail">
          <p>${esc(item.text)}</p>
          ${item.format ? `<code>${esc(item.format)}</code>` : ""}
          ${fields.length ? `<dl>${fields.map((p) => `<div><dt><code>${esc(p.name)}</code> <span>${p.required ? "Required" : "Optional"} · ${p.type} · ${p.role}</span></dt>${p.note ? `<dd>${esc(p.note)}</dd>` : ""}</div>`).join("")}</dl>` : ""}
          ${item.outcome ? `<p>${esc(item.outcome)}</p>` : ""}
          <div class="op-links">${link("#" + item.id, "Permalink", "link-2")}${link(item.href, "JSON schema", "braces")}</div>
        </div>
      </details>`
      })
      .join("")}</section>`,
    )
    .join("")
  return `<div class="filter">${icon("search")}<input type="search" placeholder="Filter by name, path or field…" aria-label="Filter reference" id="filter"></div><p id="match-count" class="compact" role="status"></p>${groups}`
}

md.renderer.rules.table_open = () =>
  '<div class="table-wrap" role="region" aria-label="Scrollable reference table" tabindex="0"><table>'
md.renderer.rules.table_close = () => "</table></div>"
md.renderer.rules.heading_open = (tokens, n, options, env) => {
  const tag = tokens[n].tag
  const title = tokens[n + 1].content
  const id = slug(title)
  if (tag === "h2") env.headings.push({ id, title })
  if (tag === "h1") return "<h1>"
  return `<${tag} id="${id}"><a href="#${id}">`
}
md.renderer.rules.heading_close = (tokens, n) =>
  tokens[n].tag === "h1" ? "</h1>" : `</a></${tokens[n].tag}>`
md.renderer.rules.fence = (tokens, n, opts, env) => {
  if (n < env.before) return ""
  const examples = []
  for (let i = n; tokens[i]?.type === "fence"; i++) {
    const token = tokens[i]
    const [lang, ...more] = token.info.split(" ")
    if (i > n && !more.length) break
    const label = more.length ? more.join(" ").slice(1, -1) : languages[lang]
    examples.push([label, lang, token.content.trimEnd()])
    if (!more.length) break
  }
  env.before = n + examples.length
  return codeBlock(examples, "code-" + n)
}
function nav(current) {
  return groups
    .map(
      ([name, items]) =>
        `<section><h2>${name}</h2>${items
          .map(
            ([key, label, i]) =>
              `<a href="${key === "index" ? "/" : "/" + key}" ${current === key ? 'aria-current="page"' : ""}>${i ? icon(i) : ""}${esc(label)}</a>`,
          )
          .join("")}</section>`,
    )
    .join("")
}
export const brand =
  '<a class="brand" href="/" aria-label="Zomma docs home"><img class="wordmark" src="/wordmark.svg" alt="Zomma"><span class="divider"></span>Docs</a>'
const controls = `<button class="search" type="button" aria-label="Search documentation" aria-keyshortcuts="Meta+k Control+k">${icon("search")}<span>Search docs…</span><kbd>⌘ K</kbd></button>
  <div class="actions">${github}<button class="icon-button" id="theme" type="button" aria-label="Toggle theme">${icon("moon")}${icon("sun")}</button>
  <a class="visit" href="https://zommalabs.com/">Zomma ${icon("arrow-up-right")}</a></div>`
const dialog = `<dialog id="search-dialog" aria-label="Search documentation"><form method="dialog">
  <div class="search-bar">${icon("search")}<input type="search" aria-label="Search all pages" placeholder="Search docs and API methods…" autocomplete="off" autofocus>
  <button type="submit" aria-label="Close search">Esc</button></div>
  <div class="hits" aria-label="Search results"></div><p class="search-hint">↑ ↓ Navigate &nbsp; ↵ Open</p></form></dialog>`

const replay = ({ replay, title }) =>
  `<video class="replay" controls muted playsinline preload="none" width="1280" height="668" poster="${replay}.webp" src="${replay}.mp4" aria-label="Replay of ${esc(title)}"></video>`

function pager(index) {
  const listed = Boolean(pages[index].replay)
  return `<nav class="pager" aria-label="Next and previous pages">${[pages[index - 1], pages[index + 1]]
    .map((p, n) =>
      p && Boolean(p.replay) === listed
        ? `<a href="${p.url}"><small>${n ? "Next" : "Previous"}</small><span>${n ? "" : icon("arrow-left")}${esc(p.label)}${n ? icon("arrow-right") : ""}</span></a>`
        : "<span></span>",
    )
    .join("")}</nav>`
}
export function render(page, entries = []) {
  const { title, description, group, key, url, label } = page
  const state = { headings: [], before: 0 }
  const html =
    md
      .render(
        page.raw.replace("<!-- interactive -->", "DEMO_SLOT").replace("<!-- replay -->", "REPLAY_SLOT").replace(/<!-- (tools|operations) -->/, ""),
        state,
      )
      .replace("<p>DEMO_SLOT</p>", demoCard())
      .replace("<p>REPLAY_SLOT</p>", () => replay(page)) + (entries.length ? reference(entries) : "")
  const headings = [...state.headings, ...entries.map(([name]) => ({ id: slug(name), title: name }))]
  const toc = headings.map((h) => `<a href="#${h.id}">${esc(h.title)}</a>`).join("")
  const canonical = origin + url
  const textURL = "/" + key + ".md"
  const schema = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: title,
    description,
    inLanguage: "en",
    mainEntityOfPage: canonical,
    url: canonical,
    publisher: { "@type": "Organization", name: "Zomma", url: "https://zommalabs.com" },
  }
  const name = esc(title) + (key === "index" ? " | Zomma API & MCP documentation" : " | Zomma Docs")
  const side = nav(page.replay ? "adapters" : key)
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}"><link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" type="text/markdown" href="${origin + textURL}">
${Object.entries(search).map(([name, value]) => `<meta name="agent:${name}" content="${esc(value)}">`).join("\n")}
<link rel="api-catalog" type="application/linkset+json" href="${origin}/.well-known/api-catalog">
<link rel="service-desc" type="application/vnd.oai.openapi+json" href="${origin}/openapi.json">
<link rel="help" href="${origin}/llms.txt"><link rel="sitemap" type="application/xml" href="/sitemap.xml">
<meta property="og:type" content="article"><meta property="og:site_name" content="Zomma Docs">
<meta property="og:title" content="${name}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${origin}/social.png"><meta property="og:image:alt" content="Zomma verifies three units outstanding on a sample purchase order."><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>
<script src="/theme.js"></script><link rel="preload" href="/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/styles.css"><script type="module" src="/site.js"></script>
</head><body data-page="${key}">
<a class="skip" href="#main">Skip to content</a>
<header><div class="top"><div class="left">
<button type="button" class="icon-button" id="menu" aria-label="Open navigation">${icon("menu")}</button>
${brand}</div>${controls}</div></header>
<div class="layout">
  <nav class="sidebar" aria-label="Documentation">${side}</nav>
  <main id="main">
    <div class="meta">
      <span>${page.replay ? link("/adapters", group) : group} ${icon("chevron-right")} <strong>${esc(label)}</strong></span>
      <div class="page-tools">
        ${headings.some((h) => h.id === "give-it-to-your-agent") ? '<button type="button" id="agent-prompt">' + icon("bot") + "Copy agent prompt</button>" : ""}
        <button type="button" id="copy-page" aria-label="Copy page" title="Copy Markdown to the clipboard">${icon("copy")}<span>Copy page</span></button>
        <a href="${textURL}" title="View Markdown" aria-label="View Markdown">${icon("file-text")}</a>
      </div>
    </div>
    <article>${html}</article>
    ${pager(pages.indexOf(page))}
    <footer>${link(repo + "/blob/main/" + page.source, "View source", "code-xml")}${link("/llms.txt", "llms.txt")}${link("/SKILL.md", "SKILL.md")}${link("/openapi.json", "OpenAPI")}</footer>
  </main>
  <aside>
    <nav class="toc" aria-label="On this page"><h2>${icon("list")}On this page</h2>${toc}</nav>
    <div class="resources"><h2>Developer resources</h2>${link("/agent-quickstart.md", "Agent quickstart", "bot")}${link("/openapi.json", "OpenAPI schema", "braces")}${link("/SKILL.md", "Download skill", "download")}</div>
  </aside>
</div>
<dialog id="drawer" aria-label="Site navigation"><div class="drawer-head">${brand}<form method="dialog"><button type="submit" aria-label="Close menu" class="icon-button">${icon("x")}</button></form></div>
<nav>${side}${github}</nav></dialog>
${dialog}<div id="toast" role="status" aria-live="polite"></div>
</body></html>`
}
