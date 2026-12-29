import { chromium } from "@playwright/test"
import { AxeBuilder } from "@axe-core/playwright"
import { existsSync, readFileSync } from "node:fs"
import { extname } from "node:path"
import assert from "node:assert/strict"
import { origin, pages } from "../site/pages.mjs"
import { handle } from "../sandbox/index.mjs"

const browser = await chromium.launch({ executablePath: process.env.DOCS_BROWSER || undefined })
const live = process.env.DOCS_LIVE === "1"
const out = process.env.DOCS_SHOTS
const snapshot = async (page, name) => {
  if (out) await page.screenshot({ path: out + "/" + name + ".png" })
}
const problems = []
const formats = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".md": "text/markdown",
  ".html": "text/html",
  ".png": "image/png",
  ".svg": "image/svg+xml",
}
async function open(width, height, colorScheme) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
    permissions: ["clipboard-read", "clipboard-write"],
  })
  const page = await context.newPage()
  page.on("pageerror", (error) => problems.push(error.message))
  if (!live)
    await page.route(origin + "/**", async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.pathname.startsWith("/api/v1/")) {
        const res = await handle(
          new Request(req.url(), { method: req.method(), headers: req.headers(), body: req.postData() }),
        )
        await route.fulfill({
          status: res.status,
          headers: Object.fromEntries(res.headers),
          body: await res.text(),
        })
      } else {
        const path =
          url.pathname === "/index.md"
            ? "dist/pages/index.md"
            : extname(url.pathname)
              ? "dist" + url.pathname
              : "dist/pages" + (url.pathname === "/" ? "/index" : url.pathname) + ".html"
        if (!existsSync(path)) return route.fulfill({ status: 404 })
        await route.fulfill({ body: readFileSync(path), contentType: formats[extname(path)] ?? "text/plain" })
      }
    })
  return page
}
async function checkWordmark(page, container = "header") {
  const logo = page.locator(container + " .wordmark")
  await logo.evaluate((img) => img.decode())
  const bounds = await logo.boundingBox()
  assert.ok(bounds && bounds.height > 0 && bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width)
  if (container === "header") {
    const search = await page.locator("header .search").boundingBox()
    const brand = await page.locator("header .brand").boundingBox()
    assert.ok(brand.x + brand.width <= search.x, "Brand overlaps search")
  }
}
async function audit(page, title) {
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze()
  for (const v of report.violations) {
    problems.push([title, v.id, v.nodes.length, v.nodes[0].target, v.nodes[0].failureSummary])
  }
}
async function goto(page, path) {
  const res = await page.goto(origin + path, { waitUntil: "load" })
  assert.equal(res.status(), 200, path)
  await page.evaluate(() => document.fonts.ready)
}
try {
  const desktop = await open(1440, 970, "light")
  await goto(desktop, "/")
  await checkWordmark(desktop)
  await snapshot(desktop, "overview")
  if (!process.env.SHORT) await audit(desktop, "home")
  for (const label of ["Python", "Node.js", "cURL", "MCP"]) {
    await desktop.getByRole("tab", { name: label, exact: true }).click()
    await desktop.locator(".demo .copy").click()
    assert.match(await desktop.evaluate(() => navigator.clipboard.readText()), /PO-417/)
    await desktop.locator("#run").click()
    await desktop.locator("#result").getByText("3 units outstanding").waitFor({ timeout: 8000 })
    assert.match(await desktop.locator("#result").textContent(), label === "MCP" ? /via MCP/ : /via REST/)
  }
  await desktop.locator("#order").selectOption("PO-419")
  await desktop.locator("#run").click()
  await desktop.locator("#result").getByText("0 units outstanding").waitFor()
  assert.match(await desktop.locator(".demo .panel:visible pre").innerText(), /PO-419/)
  await snapshot(desktop, "ran")
  await desktop.locator("#agent-prompt").click()
  await desktop.waitForFunction(async () =>
    (await navigator.clipboard.readText()).startsWith("Read https://docs.zommalabs.com/agent-quickstart.md"),
  )
  await desktop.getByRole("button", { name: "Copy page" }).click()
  await desktop.waitForFunction(async () =>
    (await navigator.clipboard.readText()).includes("https://docs.zommalabs.com/agent-quickstart.md"),
  )
  await desktop.keyboard.press("Control+k")
  await desktop.getByRole("searchbox").fill("connect my own 1Password vault")
  await desktop.locator(".hits a").first().waitFor()
  assert.equal(await desktop.locator(".hits a").first().getAttribute("href"), "/authentication#use-your-own-1password")
  await desktop.getByRole("searchbox").fill("get_task")
  await desktop.locator(".hits a").first().waitFor()
  await snapshot(desktop, "search")
  await desktop.keyboard.press("Enter")
  await desktop.waitForURL("**/reference/tools#get_task")
  assert.ok((await desktop.locator("details#get_task").getAttribute("open")) !== null)
  await desktop.locator("#filter").fill("list_computers")
  assert.equal(await desktop.locator("details:visible").count(), 1)
  await desktop.locator("#theme").click()
  await goto(desktop, "/reference/api")
  assert.equal(await desktop.locator("html").getAttribute("data-theme"), "dark")
  await desktop.locator("#connect_portal summary").click()
  await snapshot(desktop, "reference")
  if (!process.env.SHORT) await audit(desktop, "api dark")
  for (const url of ["/mcp", "/quickstart", "/setup", "/guides/rippling"]) {
    await goto(desktop, url)
    const shown = await desktop.locator("#give-it-to-your-agent ~ .code-block .plain code").first().textContent()
    await desktop.evaluate(() => navigator.clipboard.writeText(""))
    await desktop.locator("#agent-prompt").click()
    await desktop.waitForFunction(async (expected) => (await navigator.clipboard.readText()) === expected, shown)
    assert.ok(shown.includes("https://docs.zommalabs.com/"))
    if (url === "/setup") {
      await snapshot(desktop, "developer-setup")
      if (!process.env.SHORT) await audit(desktop, "developer setup")
    }
  }
  await snapshot(desktop, "checklist-guide")
  for (const { key, url } of pages.filter((page) => page.key.startsWith("portals")).slice(0, 2)) {
    await goto(desktop, url)
    await snapshot(desktop, key.replace("/", "-"))
    if (!process.env.SHORT) await audit(desktop, key)
  }
  await goto(desktop, "/examples/onboarding.html")
  assert.equal(await desktop.locator("html").getAttribute("data-theme"), "dark")
  await checkWordmark(desktop, "header strong")
  await desktop.getByText("Worker W-101").click()
  await desktop.getByText("EQ-701").waitFor()
  await desktop.getByText("Worker W-103").click()
  await desktop.getByText(/Access restricted/).waitFor()
  await snapshot(desktop, "equipment")
  if (!process.env.SHORT) await audit(desktop, "equipment")
  await desktop.close()

  for (const width of [390, 320, 768, 1024, 1280]) {
    const page = await open(width, width < 600 ? 844 : 960, width === 320 ? "dark" : "light")
    await goto(page, "/")
    await checkWordmark(page)
    await snapshot(page, "overview-" + width)
    if (width === 390) {
      await page.locator("#menu").click()
      await checkWordmark(page, "#drawer")
      await snapshot(page, "menu-mobile")
      await page.locator("#drawer").getByRole("link", { name: "Authentication", exact: true }).click()
      await page.waitForURL("**/authentication")
      await snapshot(page, "auth-mobile")
    }
    if (width === 320) {
      await goto(page, "/examples/onboarding.html")
      await page.getByText("Worker W-102").click()
      await page.getByText("EQ-702").waitFor()
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await snapshot(page, "equipment-mobile")
      if (!process.env.SHORT) await audit(page, "equipment dark")
    }
    if (process.env.SHORT) {
      await page.close()
      continue
    }
    for (const item of pages) {
      await goto(page, item.url)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (overflow > 1) problems.push([item.key, width, "overflow", overflow])
      if (width === 390 && item.key === "setup") await snapshot(page, "developer-setup-mobile")
      if (width === 390 && item.key === "guides/rippling") await snapshot(page, "checklist-guide-mobile")
      if (width === 390 && ["authentication", "quickstart", "sandbox", "reference/tools"].includes(item.key))
        await audit(page, item.key)
    }
    await page.close()
  }
} finally {
  await browser.close()
}
if (problems.length) {
  console.error(JSON.stringify(problems, null, 2))
  process.exitCode = 1
} else console.log("Desktop, mobile, examples, navigation, theme, search and copy checks passed.")
