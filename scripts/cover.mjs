// Render the docs social card using the same local fonts as the site.
import { chromium } from "@playwright/test"
import { readFileSync } from "node:fs"
const browser = await chromium.launch({ executablePath: process.env.DOCS_BROWSER || undefined })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
const font = (path) =>
  "url(data:font/woff2;base64," +
  readFileSync(
    "node_modules/@fontsource-variable/" + path + "/files/" + path + "-latin-wght-normal.woff2",
  ).toString("base64") +
  ")"
const icon = (name) => readFileSync("node_modules/lucide-static/icons/" + name + ".svg", "utf8")
await page.setContent(`<!doctype html><html lang="en"><title>Zomma API and MCP</title><style>
@font-face{font-family:Geist;src:${font("geist")};font-weight:100 900}
@font-face{font-family:Mono;src:${font("geist-mono")};font-weight:100 900}
body{margin:0;background:#182017;color:#fcfff4;font-family:Geist;overflow:hidden}
.paper{position:absolute;inset:0 0 0 52%;background:radial-gradient(#d6e28433 1.4px,transparent 1.5px) 0 0/24px 24px;mask-image:linear-gradient(90deg,transparent,#111 24%,#111 85%,transparent)}
.brand{position:absolute;left:68px;top:51px;font:600 35px Mono;letter-spacing:-3px}.brand:after{content:'';display:inline-block;width:13px;height:28px;background:#dbe99b;margin-left:6px;vertical-align:-3px}
h1{position:absolute;left:65px;top:174px;font:570 73px/1.1 Geist;letter-spacing:-4px;margin:0}
h1 b{font-weight:570;color:#dbe99b}
p{position:absolute;left:69px;top:375px;color:#c1caba;font:400 25px/1.46 Geist;letter-spacing:-.5px;margin:0}
footer{position:absolute;left:69px;bottom:57px;font:450 18px Mono;color:#dbe99b}
.card{position:absolute;border-radius:23px;background:white;color:#1d241a;box-shadow:0 20px 40px #0002;width:454px;right:68px;top:102px;overflow:hidden;border:1px solid #dbe99b}
.top{display:flex;align-items:center;gap:13px;padding:22px;font:600 21px Geist;letter-spacing:-.6px}
.top span{padding:12px;border-radius:12px;line-height:0;color:#426017;background:#eff5dd}
.top small{margin-left:auto;font:500 15px Mono;border:1px solid #d9ddd6;border-radius:8px;padding:8px}
code{display:block;background:#f5f7f3;padding:20px 26px;font:500 18px/1.75 Mono;border-block:1px solid #e2e7dd}
code b{color:#436119;font-weight:570}code span{color:#2d567d}
.row{display:flex;justify-content:space-between;padding:23px 27px;color:#5d6658;font-size:16px}
.row strong{display:block;font:580 36px Geist;color:#182017}
.note{margin:1px 20px 21px;display:flex;gap:12px;font-size:18px;padding:17px;background:#eff5dd;border-radius:13px;color:#3d5818;align-items:center;font-weight:520}
</style><body><div class="paper"></div><div class="brand">zomma</div><h1>Turn a portal<br>into <b>an API.</b></h1>
<p>Run a workflow in a web or desktop app.<br>Verify the result over REST or MCP.</p>
<footer>docs.zommalabs.com</footer>
<div class="card"><div class="top"><span>${icon("package")}</span>Orchard Supply <small>PO-417</small></div>
<code><b>get_order_v1</b>({<br>&nbsp; order_id: <span>"PO-417"</span><br>})</code>
<div class="row"><div>Ordered<strong>72</strong></div><div>Received<strong>69</strong></div><div>Outstanding<strong>3</strong></div></div>
<div class="note">${icon("circle-check")} Receipt ledger verified</div></div></body></html>`)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: "site/static/social.png" })
await browser.close()
