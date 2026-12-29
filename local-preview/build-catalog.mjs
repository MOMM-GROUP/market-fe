// Writes the catalog as plain files that the public site can serve, so no database login ever reaches a browser.
//   node build-catalog.mjs --out ../public/catalog             approved products only
//   node build-catalog.mjs --out ../public/catalog --private   unapproved ones too, for a copy behind a sign-in
// Add --photos <folder> to include the saved Sustaimarket photos, and --photo-url <address> if they will be hosted elsewhere.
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
const FIELDS = ["id", "name", "brand", "soldBy", "category", "type", "price", "currency", "available", "url", "date", "images", "details", "shops", "sizes"]

// Used to sort products into filters, and not meant to be read.
const INTERNAL = ["filter_group", "size_group", "supplement_kind"]
// The most products in one list file. The names of the files match piece() in the site's lib/shop/app.js.
const PART = 3000
const partFile = (file, i) => (i ? `${file}-${i + 1}` : file)
const slug = (name) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

const shown = (list) =>
  list
    .filter((c) => !c.private_only && SHOWN.some((re) => re.test(c.certification)))
    .map(({ certification, certifier, data_as_of, evidence_link, scope, certified_product }) => ({
      certification, certifier, data_as_of, evidence_link, scope, certified_product, label: certName({ certification }),
    }))

export function publicCatalog(raw, { includeUnapproved = false, photos = [], photoUrl = "/catalog/photo" } = {}) {
  const products = raw.products.filter((p) => includeUnapproved || p.show_on_site === true)
  const store = build({ ...raw, products, nameMatches: [] })
  const list = []
  const groups = new Map()
  // Saved photos are named by Sustaimarket's number. They are renamed to the product's id.
  const saved = new Map(photos.map((file) => [path.parse(file).name, file]))
  const copies = new Map()
  // Every size gets a page, but only one of them is in the list.
  for (const p of store.byId.values()) {
    // Sustaimarket is closing, so its links are left out and only its saved photos are used.
    const closing = p.from === "Sustaimarket"
    let images = p.images
    if (closing) {
      const file = saved.get(p.uid.slice(p.uid.lastIndexOf(":") + 1))
      const name = file && p.id + path.extname(file)
      if (file) copies.set(name, file)
      images = file ? [`${photoUrl}/${name}`] : []
    }
    const safe = { ...p, images, url: closing ? null : p.url, certifications: shown(p.certifications), productCertifications: shown(p.productCertifications), possibleMatches: [] }
    const record = { ...valuesRecord(safe), ...(images[0] ? { im: images[0] } : {}) }
    if (!p.main) list.push(record)
    const out = Object.fromEntries(FIELDS.map((k) => [k, safe[k]]))
    out.details = Object.fromEntries(Object.entries(p.details).filter(([k]) => !INTERNAL.includes(k)))
    // Other colors of the same item, each with its own link and photo. Their internal ids stay out, and "own" marks the one this page is about.
    if (out.details.versions) out.details.versions = [out.details.versions].flat().map(({ product_uid, ...version }) => (product_uid === p.uid ? { ...version, own: true } : version))
    const group = p.id.slice(0, 3)
    if (!groups.has(group)) groups.set(group, {})
    groups.get(group)[p.id] = { ...out, certifications: safe.certifications, productCertifications: safe.productCertifications, ...(closing ? { noShopLink: true } : {}), ...(p.main ? { record } : {}) }
  }
  // One list per category, so a phone only downloads the category being looked at. A long one comes in parts of about
  // the same length, best products first, so the page can start with the first part.
  const lists = new Map()
  for (const record of list) {
    const file = slug(record.c)
    if (!lists.has(file)) lists.set(file, [])
    lists.get(file).push(record)
  }
  const categories = []
  const where = new Map()
  for (const [file, records] of [...lists]) {
    const parts = Math.ceil(records.length / PART)
    const size = Math.ceil(records.length / parts)
    categories.push({ name: records[0].c, file, products: records.length, ...(parts > 1 ? { parts } : {}) })
    records.forEach((r, i) => where.set(r.id, Math.floor(i / size)))
    for (let i = 0; i < parts; i++) lists.set(partFile(file, i), records.slice(i * size, (i + 1) * size))
  }
  // A product's page only needs the part that it is in.
  for (const group of groups.values()) for (const id in group) if (where.get(id)) group[id].part = where.get(id)
  categories.sort((a, b) => b.products - a.products)
  return { list, lists, groups, copies, info: { built: new Date().toISOString(), products: list.length, private: includeUnapproved, categories } }
}

// A list goes out as one column per field instead of one object per product, which is a fifth smaller on the wire.
// The category is in the file's entry in info.json. null means the product doesn't have that field,
// and a field that few products have is stored by position instead.
export function columns(records) {
  const keys = [...new Set(records.flatMap(Object.keys))].filter((k) => k !== "c")
  const column = (k) => {
    const filled = records.flatMap((r, i) => (r[k] == null ? [] : [[i, r[k]]]))
    return filled.length < records.length / 4 ? Object.fromEntries(filled) : records.map((r) => r[k] ?? null)
  }
  return Object.fromEntries(keys.map((k) => [k, column(k)]))
}

export function write(catalog, dir, photoDir) {
  const files = [...[...catalog.lists].map(([c, v]) => [`list/${c}.json`, columns(v)]), ...[...catalog.groups].map(([g, v]) => [`p/${g}.json`, v]), ["info.json", catalog.info]].map(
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
  for (const folder of ["list", "p"]) fs.mkdirSync(path.join(dir, folder), { recursive: true })
  for (const [name, text] of files) fs.writeFileSync(path.join(dir, name), text)
  if (catalog.copies.size) fs.mkdirSync(path.join(dir, "photo"))
  for (const [name, file] of catalog.copies) fs.copyFileSync(path.join(photoDir, file), path.join(dir, "photo", name))
  return { files: files.length, bytes: files.reduce((n, [, text]) => n + Buffer.byteLength(text), 0) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (name) => {
    const at = process.argv.indexOf(name)
    return at < 0 ? undefined : process.argv[at + 1]
  }
  const out = option("--out")
  if (!out) {
    console.error("Say where to write the files: node build-catalog.mjs --out <folder>")
    process.exit(1)
  }
  const photoDir = option("--photos")
  const catalog = publicCatalog(await loadRaw(), {
    includeUnapproved: process.argv.includes("--private"),
    photos: photoDir ? fs.readdirSync(photoDir).filter((f) => /^\d+\.(jpg|png|webp)$/.test(f)) : [],
    photoUrl: option("--photo-url")?.replace(/\/$/, ""),
  })
  if (!catalog.list.length) {
    console.error("No approved products, so nothing was written. Use --private for a copy behind a sign-in.")
    process.exit(1)
  }
  const { files, bytes } = write(catalog, path.resolve(out), photoDir)
  console.log(`Wrote ${catalog.list.length.toLocaleString()} products in ${files.toLocaleString()} files (${(bytes / 1e6).toFixed(1)} MB).`)
  if (catalog.copies.size) console.log(`Copied ${catalog.copies.size.toLocaleString()} saved photos.`)
  if (catalog.info.private) console.log("This includes unapproved products. Don't put it on the public site.")
}
