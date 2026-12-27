const $ = (s, node = document) => node.querySelector(s)
const all = (s, node = document) => [...node.querySelectorAll(s)]
const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text })
const toast = $("#toast")
let timer
function announce(text) {
  toast.textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => {
    toast.textContent = ""
  }, 2400)
}
$("#theme").onclick = () => {
  const html = document.documentElement
  html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark"
  try {
    localStorage.setItem("theme", html.dataset.theme)
  } catch {}
}
const drawer = $("#drawer")
$("#menu").onclick = () => drawer.showModal()
for (const modal of all("dialog")) {
  modal.addEventListener("click", (event) => {
    if (event.target === modal || event.target.closest("a")) modal.close()
  })
}
const search = $("#search-dialog")
const searchInput = $("input", search)
const results = $(".hits")
let selected = 0
let index
async function showSearch() {
  if (drawer.open) drawer.close()
  search.showModal()
  searchInput.focus()
  searchInput.select()
  try {
    index ??= await (await fetch("/search.json")).json()
    updateSearch()
  } catch {
    results.replaceChildren(el("p", "Search is unavailable. Browse the guide index or reload to try again."))
  }
}
$(".search").onclick = showSearch
document.addEventListener("keydown", (event) => {
  if (
    ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") ||
    (event.key === "/" && !event.target.closest("input, textarea, select, [contenteditable]"))
  ) {
    event.preventDefault()
    if (search.open) search.close()
    else showSearch()
  }
})
function updateSearch() {
  if (!index) return
  const q = searchInput.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const matches = index
    .map((row) => {
      const title = row.title.toLowerCase()
      const haystack = row.text.toLowerCase()
      let score = 0
      for (const part of q) {
        if (title.includes(part)) score += 10
        else if (haystack.includes(part)) score += 2
        else return null
      }
      if (title === q.join(" ")) score += 100
      return { ...row, score }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
  results.replaceChildren(
    ...matches.map(({ title, url, subtitle }) => {
      const a = document.createElement("a")
      a.href = url
      a.append(el("strong", title), el("span", subtitle))
      return a
    }),
  )
  if (!matches.length) results.append(el("p", "No matches. Try “credentials”, “get_task” or “desktop”."))
  selected = 0
  results.firstElementChild?.classList.add("selected")
  results.scrollTop = 0
}
searchInput.oninput = updateSearch
search.addEventListener("keydown", (event) => {
  const items = all("a", results)
  if (!items.length || event.target !== searchInput) return
  if (event.key === "Enter") {
    event.preventDefault()
    items[selected].click()
  } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
    event.preventDefault()
    items[selected].classList.remove("selected")
    selected = (selected + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
    items[selected].classList.add("selected")
    items[selected].scrollIntoView({ block: "nearest" })
  }
})

const prompt = $("#agent-prompt")
if (prompt)
  prompt.onclick = async () => {
    try {
      await navigator.clipboard.writeText($(".plain code").textContent)
      announce("Agent prompt copied")
    } catch {
      location.hash = "give-it-to-your-agent"
    }
  }
const mdLink = $('link[type="text/markdown"]').href
$("#copy-page").onclick = async () => {
  try {
    const response = await fetch(new URL(mdLink).pathname)
    if (!response.ok) throw new Error()
    await navigator.clipboard.writeText(await response.text())
    announce("Copied page as Markdown")
  } catch {
    location.href = new URL(mdLink).pathname
  }
}
for (const block of all(".code-block")) {
  const copy = $(".copy", block)
  copy.onclick = async () => {
    const source = $(".panel:not([hidden]) code", block)
    try {
      await navigator.clipboard.writeText(source.textContent)
      copy.classList.add("copied")
      announce("Copied to clipboard")
      setTimeout(() => copy.classList.remove("copied"), 1600)
    } catch {
      const range = document.createRange()
      range.selectNodeContents(source)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      announce("Text selected. Use your copy shortcut.")
    }
  }
  const tabs = all('[role="tab"]', block)
  function activate(tab) {
    for (const button of tabs) {
      const active = tab === button
      button.setAttribute("aria-selected", active)
      button.tabIndex = active ? 0 : -1
      document.getElementById(button.getAttribute("aria-controls")).hidden = !active
    }
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => activate(tab)
    tab.onkeydown = (event) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key]
      if (next === undefined) return
      event.preventDefault()
      const target = tabs[(next + tabs.length) % tabs.length]
      activate(target)
      target.focus()
    }
  })
}
const filter = $("#filter")
if (filter) {
  const entries = all(".op")
  const groups = all(".operation-group")
  const search = entries.map((d) => (d.id + " " + d.textContent).toLowerCase())
  filter.oninput = () => {
    const parts = filter.value.trim().toLowerCase().split(/\s+/)
    entries.forEach((row, i) => (row.hidden = !parts.every((q) => search[i].includes(q))))
    for (const section of groups) section.hidden = !$(".op:not([hidden])", section)
    $("#match-count").textContent = all(".op:not([hidden])").length + " of " + entries.length + " entries"
    highlightSection()
  }
}
function openFragment() {
  const target = document.getElementById(location.hash.slice(1))
  if (target?.matches("details.op")) {
    if (target.hidden) {
      filter.value = ""
      filter.oninput()
    }
    target.open = true
    target.scrollIntoView({ block: "start" })
  }
}
openFragment()
addEventListener("hashchange", openFragment)
const nav = all(".toc a")
function highlightSection() {
  const headings = nav.filter((link) => document.getElementById(link.hash.slice(1))?.offsetParent)
  const active =
    headings
      .filter((link) => document.getElementById(link.hash.slice(1)).getBoundingClientRect().top <= 150)
      .pop() ?? headings[0]
  nav.forEach((link) => link.classList.toggle("selected", link === active))
}
highlightSection()
addEventListener("scroll", highlightSection, { passive: true })
$(".sidebar [aria-current]")?.scrollIntoView({ block: "nearest" })

async function lookup(order, useMCP) {
  const root = "/api/v1/portals/portal_orchard"
  const requestId = "sample-" + order.toLowerCase()
  async function send(url, data, headers = {}) {
    const response = await fetch(url, {
      method: data ? "POST" : "GET",
      credentials: "omit",
      headers: { "Content-Type": "application/json", ...headers },
      body: data && JSON.stringify(data),
    })
    if (!response.ok) throw new Error("HTTP " + response.status)
    return response.status === 202 && useMCP ? null : response.json()
  }
  const input = { order_id: order }
  if (useMCP) {
    const version = "2025-11-25"
    const headers = { Accept: "application/json, text/event-stream" }
    const rpc = (id, method, params) => send(root + "/mcp", { jsonrpc: "2.0", id, method, params }, headers)
    const hello = await rpc(1, "initialize", {
      protocolVersion: version,
      clientInfo: { name: "zomma-docs", version: "1" },
      capabilities: {},
    })
    if (hello.result?.protocolVersion !== version) throw new Error("Could not initialize MCP")
    headers["MCP-Protocol-Version"] = version
    await rpc(undefined, "notifications/initialized", {})
    async function call(id, name, args) {
      const reply = await rpc(id, "tools/call", { name, arguments: args })
      if (reply.error || reply.result?.isError) throw new Error("The MCP tool reported an error")
      return reply.result.structuredContent
    }
    const receipt = await call(2, "get_order_v1", { request_id: requestId, input })
    return call(3, "get_task", { task_id: receipt.id })
  }
  const receipt = await send(root + "/actions/get_order/v1", { input }, { "Idempotency-Key": requestId })
  return send(root + "/tasks/" + encodeURIComponent(receipt.id))
}
const order = $("#order")
if (order) {
  const run = $("#run")
  const result = $("#result")
  order.onchange = () => {
    const walker = document.createTreeWalker($(".playground-code"), NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      node.data = node.data
        .replace(/PO-41[789]/g, order.value)
        .replace(/sample-po-41[789]/g, "sample-" + order.value.toLowerCase())
    }
    result.replaceChildren()
  }
  run.onclick = async () => {
    run.disabled = order.disabled = true
    const isMCP = $('.demo [aria-selected="true"]').textContent === "MCP"
    result.textContent = "Reading " + order.value + "…"
    try {
      const task = await lookup(order.value, isMCP)
      const { ordered, received, remaining, receipts } = task.result
      if (
        task.state !== "succeeded" ||
        !task.sandbox ||
        ordered - received !== remaining ||
        received !== receipts.reduce((total, r) => total + r.quantity, 0)
      )
        throw new Error("Could not verify the receipt ledger")
      const details = document.createElement("details")
      details.append(el("summary", "View task JSON"), el("pre", JSON.stringify(task, null, 2)))
      result.replaceChildren(
        el("strong", remaining + " units outstanding"),
        el(
          "div",
          `${order.value} · ${ordered} ordered, ${received} received · Verified via ${isMCP ? "MCP" : "REST"}`,
        ),
        details,
      )
    } catch (error) {
      result.textContent =
        "Could not verify this order. " + error.message + ". Retry the example or open Quickstart."
    } finally {
      run.disabled = order.disabled = false
    }
  }
}
