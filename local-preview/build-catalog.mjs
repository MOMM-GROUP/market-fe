// Writes the catalog as plain files that the public site can serve, so no database login ever reaches a browser.
//   node build-catalog.mjs --out ../public/catalog             approved products only
//   node build-catalog.mjs --out ../public/catalog --private   unapproved ones too, for a copy behind a sign-in
// The repository is public, so never commit what this writes.
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { build, certName, loadRaw } from "./data.mjs"
import { valuesRecord } from "./values.mjs"

// Lists that may be shown to visitors. Add one only when its owner allows it.
const SHOWN = [/^USDA Organic/i, /^EPA Safer Choice/i, /^B Corp$/i]
// Names that must never appear in what visitors download.
const NEVER = /sustaimarket|otterlist|"product_uid"|private_only/i
const FIELDS = ["id", "name", "brand", "soldBy", "category", "type", "price", "currency", "available", "url", "date", "images", "details", "shops"]

const shown = (list) =>
  list
    .filter((c) => !c.private_only && SHOWN.some((re) => re.test(c.certification)))
    .map(({ certification, certifier, data_as_of, evidence_link, scope, certified_product }) => ({
      certification, certifier, data_as_of, evidence_link, scope, certified_product, label: certName({ certification }),
    }))

export function publicCatalog(raw, { includeUnapproved = false } = {}) {
  const products = raw.products.filter((p) => includeUnapproved || p.show_on_site === true)
  const store = build({ ...raw, products, nameMatches: [] })
  const list = []
  const groups = new Map()
  for (const p of store.products) {
    // Sustaimarket is closing: its links are left out, and its photos too until they are stored somewhere public.
    const closing = p.from === "Sustaimarket"
    const images = closing ? [] : p.images
    const safe = { ...p, images, url: closing ? null : p.url, certifications: shown(p.certifications), productCertifications: shown(p.productCertifications), possibleMatches: [] }
    list.push({ ...valuesRecord(safe), ...(images[0] ? { im: images[0] } : {}) })
    const out = Object.fromEntries(FIELDS.map((k) => [k, safe[k]]))
    const group = p.id.slice(0, 3)
    if (!groups.has(group)) groups.set(group, {})
    groups.get(group)[p.id] = { ...out, certifications: safe.certifications, productCertifications: safe.productCertifications, ...(closing ? { noShopLink: true } : {}) }
  }
  return { list, groups, info: { built: new Date().toISOString(), products: list.length, private: includeUnapproved } }
}

export function write(catalog, dir) {
  const files = [["list.json", catalog.list], ...[...catalog.groups].map(([g, v]) => [`p/${g}.json`, v]), ["info.json", catalog.info]].map(
    ([name, value]) => [name, JSON.stringify(value)],
  )
  for (const [name, text] of files) {
    const found = NEVER.exec(text)
    if (found) throw new Error(`Stopped: ${name} contains "${found[0]}", which visitors must not see.`)
  }
  // Only clear a folder this script made.
  if (fs.existsSync(dir) && fs.readdirSync(dir).length && !fs.existsSync(path.join(dir, "info.json")))
    throw new Error(`${dir} has other files in it. Choose an empty folder.`)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(path.join(dir, "p"), { recursive: true })
  for (const [name, text] of files) fs.writeFileSync(path.join(dir, name), text)
  return { files: files.length, bytes: files.reduce((n, [, text]) => n + Buffer.byteLength(text), 0) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf("--out")
  if (at < 0 || !process.argv[at + 1]) {
    console.error("Say where to write the files: node build-catalog.mjs --out <folder>")
    process.exit(1)
  }
  const catalog = publicCatalog(await loadRaw(), { includeUnapproved: process.argv.includes("--private") })
  if (!catalog.list.length) {
    console.error("No approved products, so nothing was written. Use --private for a copy behind a sign-in.")
    process.exit(1)
  }
  const { files, bytes } = write(catalog, path.resolve(process.argv[at + 1]))
  console.log(`Wrote ${catalog.list.length.toLocaleString()} products in ${files.toLocaleString()} files (${(bytes / 1e6).toFixed(1)} MB).`)
  if (catalog.info.private) console.log("This includes unapproved products. Don't put it on the public site.")
}
