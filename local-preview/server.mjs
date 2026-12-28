// Private preview of the MOMM catalog. Listens on this computer only and never writes to the database.
import http from "node:http"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { loadRaw, build, certName } from "./data.mjs"

const PER_PAGE = 48
// Sustaimarket photos saved on this computer. They are read in place because the download may still be running.
const PHOTO_DIR =
  process.env.MOMM_PHOTO_DIR ||
  path.join(os.homedir(), "src/moralAuthority/catalog-collector/sustaimarket/photos")
const PHOTO_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }
function savedPhoto(number) {
  if (!/^\d+$/.test(number || "")) return null
  const ext = Object.keys(PHOTO_TYPES).find((x) => fs.existsSync(path.join(PHOTO_DIR, `${number}.${x}`)))
  return ext ? { file: path.join(PHOTO_DIR, `${number}.${ext}`), type: PHOTO_TYPES[ext] } : null
}
function images(p) {
  const number = p.uid.slice(p.uid.lastIndexOf(":") + 1)
  return p.from === "Sustaimarket" && savedPhoto(number) ? [`/photo/${number}`, ...p.images.slice(1)] : p.images
}
const page = fs.readFileSync(new URL("./public/index.html", import.meta.url))

const facet = (items, key) => {
  const n = new Map()
  for (const p of items) for (const v of [key(p)].flat()) if (v) n.set(v, (n.get(v) || 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
const card = (p) => ({
  id: p.id,
  name: p.name,
  brand: p.brand,
  price: p.price,
  currency: p.currency,
  image: images(p)[0] || null,
  badge: p.certifications[0] ? certName(p.certifications[0]) : null,
})

export function createServer(store, port) {
  const { products, byId } = store
  const meta = {
    total: products.length,
    category: facet(products, (p) => p.category),
    brand: facet(products, (p) => p.brand),
    made: facet(products, (p) => p.details.made_in),
    cert: facet(products, (p) => [...new Set(p.certifications.map(certName))]),
  }
  const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`])
  return http.createServer((req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, {
        "content-type": type,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "content-security-policy":
          "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      })
      res.end(body)
    }
    const json = (o, status = 200) => send(status, "application/json; charset=utf-8", JSON.stringify(o))
    // Only answer this computer's own address, so other websites can't read the preview.
    if (!hosts.has(req.headers.host)) return send(403, "text/plain", "Forbidden")
    if (req.method !== "GET") return send(405, "text/plain", "Read only")
    const url = new URL(req.url, "http://localhost")
    const q = url.searchParams
    if (url.pathname === "/") return send(200, "text/html; charset=utf-8", page)
    if (url.pathname.startsWith("/photo/")) {
      const photo = savedPhoto(url.pathname.slice(7))
      return photo ? send(200, photo.type, fs.readFileSync(photo.file)) : send(404, "text/plain", "Not found")
    }
    if (url.pathname === "/api/meta") return json(meta)
    if (url.pathname === "/api/product") {
      const p = byId.get(q.get("id"))
      if (!p) return json({ error: "Not found" }, 404)
      // Where a product came from stays in the database but isn't shown to visitors.
      const { search, from, uid, ...rest } = p
      if (from === "Sustaimarket") Object.assign(rest, { url: null, noShopLink: true })
      return json({ ...rest, images: images(p), certifications: p.certifications.map((c) => ({ ...c, label: certName(c) })) })
    }
    if (url.pathname === "/api/products") {
      const words = (q.get("q") || "").toLowerCase().split(/\s+/).filter(Boolean)
      const is = (k, v) => !q.get(k) || q.get(k) === v
      const found = products.filter(
        (p) =>
          is("category", p.category) && is("brand", p.brand) && is("made", p.details.made_in) &&
          (!q.get("cert") || p.certifications.some((c) => certName(c) === q.get("cert"))) &&
          words.every((w) => p.search.includes(w)),
      )
      const start = Math.max(0, parseInt(q.get("start"), 10) || 0)
      return json({ total: found.length, items: found.slice(start, start + PER_PAGE).map(card) })
    }
    send(404, "text/plain", "Not found")
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 4321
  console.log("Loading the catalog. This can take a minute...")
  try {
    const store = build(await loadRaw())
    const server = createServer(store, port)
    server.on("error", (e) => {
      console.error(e.code === "EADDRINUSE" ? `Port ${port} is busy. The preview may already be running.` : e.message)
      process.exit(1)
    })
    server.listen(port, "127.0.0.1", () => {
      console.log(`Loaded ${store.products.length.toLocaleString("en-US")} products from ${store.origin}.`)
      console.log(`Open http://localhost:${port} in your browser. Press Control+C here to stop.`)
    })
  } catch (e) {
    console.error(`Could not start: ${e.message}`)
    process.exit(1)
  }
}
