import { readFileSync } from "node:fs"
import { join } from "node:path"
import { searchRows } from "../site/static/search.js"

const index = JSON.parse(readFileSync(join(process.cwd(), "dist", "search.json"), "utf8"))
const origin = "https://docs.zommalabs.com"

export function searchMarkdown(query) {
  const results = searchRows(index, query).slice(0, 6)
  const lines = ["# Zomma documentation", ""]
  if (!results.length) lines.push("No matching documentation. Try a shorter phrase or a tool name.", "")
  for (const row of results) {
    const path = row.url.split("#")[0]
    const md = origin + (path === "/" ? "/index" : path) + ".md"
    lines.push("## [" + row.title + "](" + origin + row.url + ")", "")
    lines.push(row.summary, "", "[Read the Markdown](" + md + ")", "")
  }
  return [...lines, "[Documentation index](" + origin + "/llms.txt)", ""].join("\n")
}

export default function search(request, response) {
  response.setHeader("Content-Type", "text/markdown; charset=utf-8")
  response.setHeader("X-Robots-Tag", "noindex")
  response.setHeader("Cache-Control", "private, no-store")
  const send = (status, text) => {
    response.statusCode = status
    response.end(request.method === "HEAD" ? undefined : text)
  }
  if (!["GET", "HEAD"].includes(request.method)) {
    response.setHeader("Allow", "GET, HEAD")
    return send(405, "Search with GET and the q query parameter.\n")
  }
  const params = new URL(request.url, origin).searchParams
  const query = params.get("q")?.trim()
  if (!query || !/[\p{L}\p{N}_]/u.test(query))
    return send(400, "Supply search terms in q. Try [1Password setup](/.well-known/search?q=1Password).\n")
  return send(200, searchMarkdown(query))
}
