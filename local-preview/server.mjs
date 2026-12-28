// Private preview of the MOMM catalog. Listens on this computer only and never writes to the database.
import http from "node:http"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { loadRaw, build, certName } from "./data.mjs"
import { valuesRecord } from "./values.mjs"
import { search } from "./secondhand.mjs"
import { SAMPLE } from "./secondhand-sample.mjs"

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
const secondhand = fs.readFileSync(new URL("./public/secondhand.html", import.meta.url))

const scripts = new Map(
  ["icons.js", "rules.js", "app.js", "fabrics.js", "secondhand.js"].map((f) => [`/${f}`, fs.readFileSync(new URL(`./public/${f}`, import.meta.url))]),
)

export function createServer(store, port, findSecondhand = search) {
  const { products, byId } = store
  const records = products.map((p) => [p, valuesRecord(p)])
  // The whole list goes to the page once, so filters answer without another request.
  const shopList = () => {
    // One folder listing instead of a lookup per product.
    const saved = new Set((fs.existsSync(PHOTO_DIR) ? fs.readdirSync(PHOTO_DIR) : []).map((f) => f.split(".")[0]))
    return records.map(([p, r]) => {
      const number = p.uid.slice(p.uid.lastIndexOf(":") + 1)
      return { ...r, im: p.from === "Sustaimarket" && saved.has(number) ? `/photo/${number}` : p.images[0] }
    })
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
          "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      })
      res.end(body)
    }
    const json = (o, status = 200) => send(status, "application/json; charset=utf-8", JSON.stringify(o))
    // Only answer this computer's own address, so other websites can't read the preview.
    if (!hosts.has(req.headers.host)) return send(403, "text/plain", "Forbidden")
    if (req.method !== "GET") return send(405, "text/plain", "Read only")
    const url = new URL(req.url, "http://localhost")
    if (url.pathname === "/") return send(200, "text/html; charset=utf-8", page)
    if (scripts.has(url.pathname)) return send(200, "text/javascript; charset=utf-8", scripts.get(url.pathname))
    if (url.pathname.startsWith("/photo/")) {
      const photo = savedPhoto(url.pathname.slice(7))
      return photo ? send(200, photo.type, fs.readFileSync(photo.file)) : send(404, "text/plain", "Not found")
    }
    if (url.pathname === "/secondhand") return send(200, "text/html; charset=utf-8", secondhand)
    if (url.pathname === "/api/secondhand") {
      if (url.searchParams.has("sample")) return json(SAMPLE)
      const q = (url.searchParams.get("q") || "").trim().slice(0, 100)
      return void findSecondhand(q).then(json, (e) => {
        console.error(e.message)
        json({ error: "Search failed" }, 500)
      })
    }
    if (url.pathname === "/api/products") return json(shopList())
    if (url.pathname === "/api/product") {
      const p = byId.get(url.searchParams.get("id"))
      if (!p) return json({ error: "Not found" }, 404)
      // Where a product came from stays in the database but isn't shown to visitors.
      const { from, uid, main, others, ...rest } = p
      // Other sizes aren't in the list, so their page needs their own entry.
      if (main) rest.record = valuesRecord(p)
      if (from === "Sustaimarket") Object.assign(rest, { url: null, noShopLink: true })
      const label = ({ site, ...c }) => ({ ...c, label: certName(c) })
      return json({
        ...rest,
        images: images(p),
        certifications: p.certifications.map(label),
        productCertifications: p.productCertifications.map(label),
        possibleMatches: p.possibleMatches.map(label),
      })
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
