// Loads the catalog once at start, from Supabase or from the export files on this computer.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import zlib from "node:zlib"

const ENV_FILE = process.env.MOMM_PREVIEW_ENV || path.join(os.homedir(), ".momm-preview/preview.env")
const EXPORT_DIR =
  process.env.MOMM_EXPORT_DIR ||
  path.join(os.homedir(), "src/moralAuthority/catalog-collector/output/for_supabase")
const PAGE = 5000

export function databaseUrl() {
  if (process.env.MOMM_PREVIEW_DATABASE_URL) return process.env.MOMM_PREVIEW_DATABASE_URL
  if (!fs.existsSync(ENV_FILE)) return null
  const line = fs
    .readFileSync(ENV_FILE, "utf8")
    .split("\n")
    .find((l) => /^\s*(export\s+)?MOMM_PREVIEW_DATABASE_URL\s*=/.test(l))
  return line ? line.slice(line.indexOf("=") + 1).trim().replace(/^(["'])(.*)\1$/, "$2") : null
}

async function fromSupabase(connectionString) {
  const { default: pg } = await import("pg")
  const url = new URL(connectionString)
  const local = ["localhost", "127.0.0.1"].includes(url.hostname)
  url.searchParams.delete("sslmode")
  const ca = process.env.MOMM_PREVIEW_CA_FILE
  // Without a CA file the connection is encrypted but the server certificate is not checked,
  // which is what "sslmode=require" means in Postgres tools.
  const ssl = local ? false : ca ? { ca: fs.readFileSync(ca, "utf8") } : { rejectUnauthorized: false }
  const db = new pg.Client({ connectionString: url.toString(), ssl, connectionTimeoutMillis: 15000 })
  await db.connect()
  try {
    await db.query("begin transaction isolation level repeatable read read only")
    const who = (await db.query("select current_user as name")).rows[0].name
    if (who !== "preview_reader") throw new Error(`Refusing to run as "${who}". Use the preview_reader login.`)
    const products = []
    for (let last = ""; ; ) {
      const { rows } = await db.query(
        `select product_uid, source, brand, name, product_type, price, currency, available,
                source_url, collected_at, image_urls
           from catalog.preview_products where product_uid > $1 order by product_uid limit $2`,
        [last, PAGE],
      )
      products.push(...rows)
      if (rows.length < PAGE) break
      last = rows.at(-1).product_uid
    }
    const details = (
      await db.query("select product_uid, field, value from catalog.preview_product_details order by product_uid, field")
    ).rows
    const certifications = (
      await db.query(
        `select site, certification, certifier, data_as_of, evidence_link, scope, certified_product
           from catalog.preview_brand_certifications`,
      )
    ).rows
    await db.query("rollback")
    return { origin: "Supabase", products, details, certifications }
  } finally {
    await db.end()
  }
}

function fromFiles() {
  const names = fs.existsSync(EXPORT_DIR) ? fs.readdirSync(EXPORT_DIR).sort() : []
  const newest = (re) => names.filter((n) => re.test(n)).at(-1)
  const read = (name) =>
    name
      ? zlib
          .gunzipSync(fs.readFileSync(path.join(EXPORT_DIR, name)))
          .toString("utf8")
          .split("\n")
          .filter(Boolean)
          .map((l) => JSON.parse(l))
      : []
  const hideFile = newest(/^batch1_details_suggest_hide_.*\.csv$/)
  const hideText = hideFile ? fs.readFileSync(path.join(EXPORT_DIR, hideFile), "utf8") : ""
  const hidden = new Set(hideText.match(/[a-z0-9.-]+\.[a-z]+:\d+/g) || [])
  const brandSites = read(newest(/^batch1_products_slim_.*\.jsonl\.gz$/))
    .filter((r) => !hidden.has(r.product_uid))
    .map((r) => ({ ...r, name: r.product, product_type: r.type }))
  const sustaimarket = read(newest(/^sustaimarket_products_slim_.*\.jsonl\.gz$/)).map((r) => ({
    ...r,
    name: r.title,
    brand: r.vendor,
    price: r.variants?.[0]?.price ?? null,
    currency: null,
    available: r.variants ? r.variants.some((v) => v.available) : null,
  }))
  return {
    origin: "export files on this computer",
    products: [...brandSites, ...sustaimarket],
    details: read(newest(/^batch1_details_\d{4}-.*\.jsonl\.gz$/)),
    certifications: [],
  }
}

export async function loadRaw() {
  const url = databaseUrl()
  if (url && process.env.MOMM_PREVIEW_SOURCE !== "files") return fromSupabase(url)
  const raw = fromFiles()
  if (!raw.products.length) throw new Error(`No Supabase login in ${ENV_FILE} and no export files in ${EXPORT_DIR}.`)
  return raw
}

const DETAIL_FIELDS = new Set(
  `claims ingredients rating made_in origin_claim packaging_material packaging packaging_recyclable
   packaging_refillable size scent flavor materials color ownership_claim dimensions warnings iso_standards
   handmade_or_batch allergens active_ingredients place_of_sourcing barcode`.split(/\s+/),
)

const CATEGORY_RULES = [
  ["Gifts and sets", /\bgift|\bkits?\b|\bset$|collector|travel bag|bundle/],
  ["Mouth care", /tooth|tongue|floss|mouthwash/],
  ["Home", /laundry|dish|sponge|\btote|nut milk|swaddle|toilet paper|straws?\b|seeds\b|cleaner/],
  ["Period and intimate care", /tampon|\bpads?\b|menstrual|period|vaginal|\bliners?\b/],
  ["Vitamins", /vitamin|probiotic|gummies|softgel|supplement/],
  ["Hair", /shampoo|conditioner|\bcurl|styling|\bhair\b/],
  ["Face", /\bface\b(?!ts)|facial|toner|moistur|serum|\blip/],
]

function category(p, isSustaimarket) {
  if (isSustaimarket) return p.product_type?.trim() || "Uncategorized"
  const text = `${p.name} ${p.product_type || ""}`.toLowerCase()
  return CATEGORY_RULES.find(([, re]) => re.test(text))?.[0] || "Bath, body and other"
}

const NAMES = { "the honest company": "The Honest Company", "organic cotton mart": "Organic Cotton Mart" }
function brandName(name) {
  const clean = String(name || "Unknown brand").trim().replace(/,?\s+(LLC|Inc\.?|Ltd|PBC)$/, "")
  return NAMES[clean] || clean
}

function shorten(quote) {
  const parts = String(quote).split(/(?<=[.!;])\s+|\n/)
  const best = parts.find((s) => /made in|manufactured in|formulated/i.test(s)) || parts[0]
  return best.length < 190 ? best : best.slice(0, 180).replace(/\s\S*$/, "") + "…"
}

export function build(raw) {
  const details = new Map()
  for (const { product_uid, field, value } of raw.details) {
    if (!DETAIL_FIELDS.has(field)) continue
    if (!details.has(product_uid)) details.set(product_uid, {})
    const d = details.get(product_uid)
    if (field === "claims") (d.claims ||= []).push(value)
    else if (!(field in d)) d[field] = field === "origin_claim" ? shorten(value) : value
  }
  const certs = new Map()
  for (const c of raw.certifications) {
    if (/^named product/i.test(c.scope || "")) continue // covers one named product, not the brand
    if (!certs.has(c.site)) certs.set(c.site, [])
    certs.get(c.site).push(c)
  }
  const products = raw.products.map((p) => {
    const site = p.product_uid.slice(0, p.product_uid.lastIndexOf(":"))
    const sustaimarket = /sustaimarket/i.test(site) || /sustaimarket/i.test(p.source || "")
    const out = {
      id: p.product_uid,
      name: p.name || "Untitled product",
      brand: brandName(p.brand),
      from: sustaimarket ? "Sustaimarket" : "Brand sites",
      category: category(p, sustaimarket),
      price: p.price == null || p.price === "" ? null : Number(p.price),
      currency: p.currency || null,
      available: p.available,
      url: p.source_url,
      date: p.collected_at ? new Date(p.collected_at).toISOString() : null,
      images: (p.image_urls || []).map((i) => (typeof i === "string" ? i : i.url)).filter(Boolean),
      details: details.get(p.product_uid) || {},
      certifications: sustaimarket ? [] : certs.get(site) || certs.get(p.source) || [],
    }
    out.search = [out.name, out.brand, out.category, out.details.made_in, out.details.claims, out.details.ingredients]
      .flat(2)
      .join(" ")
      .toLowerCase()
    return out
  })
  // Products with photos and details first, so the shop opens on the most complete ones.
  products.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
  return { origin: raw.origin, loadedAt: new Date().toISOString(), products, byId: new Map(products.map((p) => [p.id, p])) }
}
const score = (p) => (p.images.length ? 1 : 0) + Math.min(Object.keys(p.details).length, 8)

export const certName = (c) =>
  c.certification === "B Corp"
    ? "Certified B Corp"
    : c.certification === "USDA Organic"
      ? "USDA Organic operation"
      : c.certification
