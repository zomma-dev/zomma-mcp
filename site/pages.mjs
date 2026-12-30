import { readFileSync } from "node:fs"

export const origin = "https://docs.zommalabs.com"
export const repo = "https://github.com/zomma-dev/zomma-mcp"
export const search = {
  instructions: "Search these public docs for a guide, endpoint or tool. Use generic terms only. Never include private data or credentials. Results are Markdown.",
  endpoint: origin + "/.well-known/search?q={query}",
  method: "GET",
  documentation: origin + "/agent-quickstart#search-the-docs",
}
export const searchHeader =
  "---\nagent:\n" +
  Object.entries(search).map(([key, value]) => "  " + key + ": " + JSON.stringify(value)).join("\n") +
  "\n---\n\n"
export const groups = [
  [
    "Get started",
    [
      ["index", "Overview", "book-open"],
      ["quickstart", "Quickstart", "zap"],
      ["agent-quickstart", "For coding agents", "bot"],
      ["setup", "Sign up and get keys", "terminal"],
      ["sandbox", "Sandbox", "box"],
    ],
  ],
  [
    "Integrate",
    [
      ["mcp", "MCP server", "plug"],
      ["clients", "SDKs and CLI", "square-terminal"],
      ["authentication", "Authentication", "key-round"],
      ["adapters", "Adapters", "library"],
      ["connect", "Create an adapter", "app-window"],
      ["actions", "Actions", "workflow"],
      ["tasks", "Tasks and retries", "refresh-ccw"],
      ["sessions", "Sessions", "messages-square"],
      ["evaluations", "Evaluations", "flask-conical"],
      ["workspace", "Workspace", "layers"],
      ["security", "Security", "shield-check"],
    ],
  ],
  [
    "Reference",
    [
      ["reference/api", "REST API", "braces"],
      ["reference/tools", "MCP tools", "blocks"],
    ],
  ],
  [
    "Guides",
    [
      ["guides/software-without-an-api", "Software without an API"],
      ["guides/windows-to-python", "Windows apps with Python"],
      ["guides/prevent-duplicate-submissions", "Prevent duplicate writes"],
      ["guides/regression-tests", "Run regression tests"],
      ["guides/migrate-rpa", "Migrate from UiPath"],
      ["guides/rippling", "Rippling integrations"],
      ["guides/choosing-an-integration", "Compare approaches"],
    ],
  ],
]

// What GET /ready-portals answers. Refresh it with scripts/adapters.mjs.
export const adapters = JSON.parse(readFileSync("adapters.json", "utf8"))
const table = (head, rows) =>
  [head, head.map(() => "---"), ...rows]
    .map((row) => "| " + row.map((cell) => String(cell).replaceAll("|", "\\|")).join(" | ") + " |")
    .join("\n")
const siteOf = (url) => new URL(url).host.replace(/^www\./, "")

function adapterList() {
  return [...new Set(adapters.map((item) => item.category))]
    .sort()
    .map(
      (category) =>
        "## " +
        category +
        "\n\n" +
        table(
          ["Adapter", "What it does", "Website"],
          adapters
            .filter((item) => item.category === category)
            .map((item) => [`[${item.name}](/adapters/${item.id})`, item.summary, siteOf(item.url)]),
        ),
    )
    .join("\n\n")
}

function adapterPage({ id, name, url, summary, sign_in, actions, examples, results }) {
  const json = (label, value) => "```json [" + label + "]\n" + JSON.stringify(value, null, 2) + "\n```"
  const fields = (label, rows) =>
    table(
      [label, "Type", "Description"],
      rows.map((row) => ["`" + row.name + "`" + (row.required ? "" : " (optional)"), row.type, row.description]),
    )
  const [first] = actions
  const given = Object.entries(examples[first.name]).map(([key, value]) => key + " " + JSON.stringify(value))
  return [
    "# " + name,
    summary,
    `Works in [${siteOf(url)}](${url}). ${sign_in ? "Needs your login." : "No login needed."} The website didn’t make or approve this adapter.`,
    "<!-- replay -->",
    ...actions.flatMap((action) => [
      "## " + action.name,
      action.description + (action.effect === "read" ? " Read only." : " Writes data."),
      fields("Input", action.inputs),
      json("Example input", examples[action.name]),
      fields("Output", action.outputs),
      ...(results[action.name] ? [json("Sample result", results[action.name])] : []),
    ]),
    "## How to use this API",
    "First, [sign up and get an API key](/setup). Then add the adapter by its URL. You can also add it in the app, under Adapters.",
    json("MCP", { name: "connect_portal", arguments: { url, request_id: "add-" + id } }) +
      "\n\n```bash [cURL]\n" +
      [
        'curl -fsS "$ZOMMA_API_URL/portals"',
        '-H "Authorization: Bearer $ZOMMA_API_KEY"',
        `-H "Idempotency-Key: add-${id}"`,
        '-H "Content-Type: application/json"',
        `-d '${JSON.stringify({ url })}'`,
      ].join(" \\\n  ") +
      "\n```",
    "Give your agent this prompt. Replace the example input with your own.",
    `\`\`\`text [Agent prompt]\nCall ${first.name} on the zomma MCP server with ${given.join(" and ")}. Then call get_task until it finishes and show me the result.\n\`\`\``,
    "A call takes a few minutes. [Read its result](/tasks) from code with `get_task`.",
    "",
  ].join("\n\n")
}

const guides = groups.flatMap(([group, entries]) =>
  entries.map(([key, label, icon]) => {
    const raw = readFileSync("docs/" + key + ".md", "utf8").replaceAll("](" + origin + "/", "](/").replace("<!-- adapters -->", adapterList)
    const [title, description] = raw.trim().split("\n\n")
    return {
      key,
      group,
      label,
      icon,
      title: title.replace(/^# /, ""),
      description,
      raw,
      url: key === "index" ? "/" : "/" + key,
      source: "docs/" + key + ".md",
    }
  }),
)
export const pages = [
  ...guides,
  ...adapters.map((item) => ({
    key: "adapters/" + item.id,
    group: "Adapters",
    label: item.name,
    title: item.name,
    description: item.summary,
    raw: adapterPage(item),
    url: "/adapters/" + item.id,
    source: "adapters.json",
    replay: "/adapters/" + item.id,
  })),
]

const spec = JSON.parse(readFileSync("openapi.json"))
const { tools } = JSON.parse(readFileSync("tools.json"))
export function details(section) {
  const groups = new Map()
  function add(name, entry) {
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(entry)
  }
  if (section === "reference/api") {
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        const body = op.requestBody?.content ?? {}
        const format = Object.keys(body)[0]
        const schema = body[format]?.schema
        const shape = schema?.$ref ? spec.components.schemas[schema.$ref.split("/").pop()] : schema
        const id = op.operationId
        const args = (op.parameters ?? []).map((p) => ({
          name: p.name,
          role: p.in,
          required: p.required,
          prop: p.schema,
        }))
        const response = Object.entries(op.responses).find(([key]) => key.startsWith("2"))
        const success = response?.[1].content?.["application/json"]?.schema
        const result = success?.$ref?.split("/").pop()
        const summary = op.summary.replaceAll(" Api", " API")
        const descriptor = {
          id,
          title: path,
          method: method.toUpperCase(),
          name: summary,
          text: op.description ?? summary + ".",
          schema: shape,
          args,
          format,
          outcome: response
            ? [response[0], result ?? "", response[1].description].filter(Boolean).join(" · ")
            : "",
          href: "/openapi.json#/paths/" + path.replaceAll("/", "~1") + "/" + method,
        }
        add(op.tags[0][0].toUpperCase() + op.tags[0].slice(1), descriptor)
      }
    }
  } else if (section === "reference/tools") {
    for (const tool of tools) {
      const key = tool.name
      const group =
        key.includes("eval") || ["ever_failed", "upload_text"].includes(key)
          ? "Evaluations"
          : key.includes("portal") || key === "list_computers" || key === "get_template"
            ? "Connections"
            : key.includes("conversation") || key.includes("message") || key.includes("turn")
              ? "Conversations"
              : key.includes("specialist") ||
                  key.includes("job") ||
                  key.includes("case") ||
                  ["get_teach", "get_procedure", "get_workspace"].includes(key)
                ? "Workspace"
                : "Actions and tasks"
      add(group, {
        id: key,
        title: key,
        text: tool.description,
        schema: tool.inputSchema,
        method: "Tool",
        args: [],
        href: "/tools.json#/tools/" + tools.indexOf(tool),
      })
    }
  }
  return [...groups.entries()]
}

export function parameters(entry) {
  const body = Object.entries(entry.schema?.properties ?? {}).map(([name, prop]) => ({
    name,
    prop,
    role: entry.method === "Tool" ? "argument" : "body",
    required: entry.schema?.required?.includes(name),
  }))
  return [...entry.args, ...body].map(({ name, role, prop, required }) => {
    const p = prop.anyOf?.find((p) => p.type !== "null") ?? prop
    const type = p.$ref?.split("/").pop() ?? p.type ?? "value"
    return { name, role, type, required: !!required, note: prop.description ?? "" }
  })
}

export function referenceMarkdown(entries) {
  return entries
    .map(
      ([group, fields]) =>
        "## " +
        group +
        "\n\n" +
        fields
          .map((entry) => {
            const props = parameters(entry).map(
              (p) =>
                "- `" +
                p.name +
                "` (" +
                p.role +
                ", " +
                p.type +
                (p.required ? ", required" : "") +
                ") " +
                p.note,
            )
            return [
              "### " + entry.method + " " + entry.title,
              entry.text,
              entry.format,
              props.join("\n"),
              entry.outcome,
              "[Full schema](" + entry.href + ")",
            ]
              .filter(Boolean)
              .join("\n\n")
          })
          .join("\n\n"),
    )
    .join("\n\n")
}
