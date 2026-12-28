// The README and link previews use the same wordmark, colors and fonts as the docs.
import { chromium } from "@playwright/test"
import { readFileSync } from "node:fs"

const browser = await chromium.launch({ executablePath: process.env.DOCS_BROWSER || undefined })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
const asset = (name) => readFileSync("site/static/" + name)
const brand = asset("brand.css")
  .toString()
  .replaceAll(
    /url\(\/(.*?\.woff2)\)/g,
    (_, name) => "url(data:font/woff2;base64," + asset(name).toString("base64") + ")",
  )
const icon = (name) => readFileSync("node_modules/lucide-static/icons/" + name + ".svg", "utf8")

await page.setContent(`<!doctype html><html lang="en"><title>Zomma API and MCP</title><style>
${brand}
body{margin:0;height:630px;overflow:hidden;color:white;font:400 18px var(--sans);word-spacing:.07em;
  background:radial-gradient(ellipse at 76% 48%,#5c84ee 0%,transparent 51%),linear-gradient(125deg,#3a62d2,#2648ad)}
.wordmark{position:absolute;left:60px;top:52px;width:150px;filter:brightness(0) invert(1)}
h1{position:absolute;left:57px;top:166px;font:400 76px/1.03 var(--sans);letter-spacing:-.024em;word-spacing:.055em;margin:0}
p{position:absolute;left:61px;top:362px;color:#e6ecff;font:400 26px/1.42 var(--sans);margin:0}
footer{position:absolute;left:61px;bottom:54px;font:350 18px var(--mono)}
.card{position:absolute;top:50%;transform:translateY(-50%);right:60px;width:460px;border-radius:22px;overflow:hidden;
  color:var(--ink);background:var(--panel);box-shadow:0 22px 50px -18px #101a3366}
.top{display:flex;align-items:center;gap:14px;padding:22px;font:500 22px var(--sans);letter-spacing:-.015em}
.top span{padding:12px;border-radius:12px;line-height:0;color:var(--active);background:var(--selected)}
.top small{margin-left:auto;font:400 15px var(--mono);border:1px solid var(--line2);border-radius:9px;padding:9px 12px}
code{display:block;background:var(--bg);padding:20px 26px;font:350 18px/1.75 var(--mono);border-block:1px solid var(--line)}
code b{color:var(--accent);font-weight:400}
code span{color:var(--active)}
code,.top small,footer{font-stretch:75%;word-spacing:normal}
.row{display:flex;justify-content:space-between;padding:23px 27px;color:var(--muted);font-size:17px}
.row strong{display:block;font:450 36px var(--sans);margin-top:5px;color:var(--ink)}
.note{margin:1px 20px 21px;display:flex;gap:12px;font-size:18px;padding:17px;background:var(--glow);border-radius:12px;
  color:var(--active);align-items:center;font-weight:500}
</style><body><img class="wordmark" src="data:image/svg+xml;base64,${asset("wordmark.svg").toString("base64")}" alt="Zomma">
<h1>Turn a portal<br>into an API.</h1>
<p>Run a workflow in a web or desktop app.<br>Verify the result over REST or MCP.</p>
<footer>docs.zommalabs.com</footer>
<div class="card"><div class="top"><span>${icon("package")}</span>Orchard Supply <small>PO-417</small></div>
<code><b>get_order_v1</b>({<br>&nbsp; order_id: <span>"PO-417"</span><br>})</code>
<div class="row"><div>Ordered<strong>72</strong></div><div>Received<strong>69</strong></div><div>Outstanding<strong>3</strong></div></div>
<div class="note">${icon("circle-check")} Receipt ledger verified</div></div></body></html>`)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: "site/static/social.png" })
await browser.close()
