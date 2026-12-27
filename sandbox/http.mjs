import { createServer } from "node:http"
import { handle } from "./index.mjs"

// Share the same request handling between the local demo and the hosted fixture.
export async function serve(req, res, origin) {
  const url = new URL(req.url, origin)
  if (url.origin !== origin) return res.writeHead(400).end()
  if (url.pathname === "/api/sandbox") url.pathname = "/api/v1/" + (url.searchParams.get("route") || "")
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > 65536) return res.writeHead(413).end()
    chunks.push(chunk)
  }
  const body = ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks)
  const response = await handle(
    new Request(url, { method: req.method === "HEAD" ? "GET" : req.method, headers: req.headers, body }),
  )
  res.writeHead(response.status, {
    ...Object.fromEntries(response.headers),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  })
  res.end(req.method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer()))
}

export function start(port = 0) {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const host = "127.0.0.1:" + server.address().port
      if (req.headers.host !== host) return res.writeHead(403).end()
      serve(req, res, "http://" + host).catch(() => res.writeHead(400).end())
    })
    server.once("error", reject)
    server.listen(port, "127.0.0.1", () =>
      resolve({
        baseURL: "http://127.0.0.1:" + server.address().port + "/api/v1",
        close: () => new Promise((done) => server.close(done)),
      }),
    )
  })
}
