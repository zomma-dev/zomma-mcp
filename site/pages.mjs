import { readFileSync } from "node:fs"

export const origin = "https://docs.zommalabs.com"
export const repo = "https://github.com/zomma-dev/zomma-mcp"
export const search = {
  instructions:
    "Search these public docs for a guide, endpoint or tool. Use generic terms only. Never include private data or credentials. Results are Markdown.",
  endpoint: origin + "/.well-known/search?q={query}",
  method: "GET",
  documentation: origin + "/agent-quickstart#search-the-docs",
}
export const searchHeader =
  "---\nagent:\n" +
  Object.entries(search)
    .map(([key, value]) => "  " + key + ": " + JSON.stringify(value))
    .join("\n") +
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
      ["portals", "Ready portals", "store"],
      ["connect", "Connect a portal", "app-window"],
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

// The same list as GET /api/v1/ready-portals. Copy it from there after a release.
export const { portals: readyPortals } = JSON.parse(readFileSync("ready-portals.json", "utf8"))
const cell = (text) => String(text).replaceAll("|", "\\|")
const table = (head, rows) =>
  [head, head.map(() => "---"), ...rows].map((row) => "| " + row.map(cell).join(" | ") + " |").join("\n")
const signIn = (portal) =>
  portal.sign_in
    ? "It needs your own sign-in. Zomma confirms these actions on your account before you can call them."
    : "It needs no sign-in, so you can call its actions as soon as you connect it."

function readyPortalList() {
  const categories = [...new Set(readyPortals.map((p) => p.category))].sort()
  return categories
    .map(
      (category) =>
        "## " +
        category +
        "\n\n" +
        table(
          ["Portal", "What you can do", "Actions"],
          readyPortals
            .filter((p) => p.category === category)
            .map((p) => [
              `[${p.name}](/portals/${p.id})`,
              p.summary,
              p.actions.map((action) => "`" + action.name + "`").join(", "),
            ]),
        ),
    )
    .join("\n\n")
}

function readyPortalPage(portal) {
  const json = (value) => JSON.stringify(value, null, 2)
  const fields = (label, rows) =>
    table(
      [label, "Type", "Description"],
      rows.map((f) => [
        "`" + f.name + "`" + (f.required || label !== "Input" ? "" : " (optional)"),
        f.type,
        f.description,
      ]),
    )
  return [
    "# " + portal.name,
    portal.summary,
    `Zomma works in [this website](${portal.url}) for you and returns typed results over REST or MCP. Zomma isn’t affiliated with its owner. ` +
      signIn(portal),
    "## Connect it",
    "Use the setup CLI, or call `connect_portal` with a [workspace key](/setup).",
    "```bash [CLI]\nnpx --yes --package=" +
      setupPackage +
      " zomma setup \\\n  --url " +
      portal.url +
      portal.actions.map((a) => " \\\n  --action " + a.name + "@" + a.version).join("") +
      "\n```",
    "```json [MCP]\n" +
      json({ name: "connect_portal", arguments: { url: portal.url, request_id: "connect-" + portal.id } }) +
      "\n```",
    ...portal.actions.flatMap((action) => [
      "## " + action.name,
      action.description + (action.effect === "read" ? " Read only." : " Changes data."),
      fields("Input", action.inputs),
      fields("Result", action.outputs),
      ...(portal.examples[action.name]
        ? ["```json [Example input]\n" + json({ input: portal.examples[action.name] }) + "\n```"]
        : []),
    ]),
    "## Read the result",
    "A call starts a task that takes a few minutes. Follow it with [get_task](/tasks) and check its `evidence`. Need something else from this site? [Add an action](/actions).",
    "",
  ].join("\n\n")
}
const setupPackage =
  origin + "/zomma-portals-" + JSON.parse(readFileSync("package.json", "utf8")).version + ".tgz"

const guides = groups.flatMap(([group, entries]) =>
  entries.map(([key, label, icon]) => {
    const raw = readFileSync("docs/" + key + ".md", "utf8")
      .replaceAll("](" + origin + "/", "](/")
      .replace("<!-- portals -->", readyPortalList)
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
  ...readyPortals.map((portal) => ({
    key: "portals/" + portal.id,
    group: "Ready portals",
    label: portal.name,
    title: portal.name,
    description: portal.summary,
    raw: readyPortalPage(portal),
    url: "/portals/" + portal.id,
    source: "ready-portals.json",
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
