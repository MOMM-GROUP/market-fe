// Live secondhand search. Results are fetched when someone searches and are never saved to the database.
// Only official connections belong here: eBay's Browse API and product feeds that a site gives its affiliates.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fabricsIn } from "./public/fabrics.js"
import { colors } from "./values.mjs"

const HOME = path.join(os.homedir(), ".momm-preview")
const MOST = 200 // listings per site for one search
const DETAILS = 60 // eBay listings to open for their brand and fabric

export function settings(env = process.env) {
  const file = env.MOMM_PREVIEW_ENV || path.join(HOME, "preview.env")
  const saved = {}
  if (fs.existsSync(file))
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const m = /^\s*(?:export\s+)?(\w+)\s*=\s*(.*?)\s*$/.exec(line)
      if (m) saved[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2")
    }
  const get = (k) => env[k] || saved[k] || ""
  return {
    ebayId: get("EBAY_CLIENT_ID"),
    ebaySecret: get("EBAY_CLIENT_SECRET"),
    ebayCampaign: get("EBAY_CAMPAIGN_ID"),
    ebaySandbox: get("EBAY_SANDBOX") === "1",
    feedDir: get("MOMM_SECONDHAND_FEEDS") || path.join(HOME, "secondhand-feeds"),
  }
}

const https = (u) => (/^https:\/\//i.test(u || "") ? u : null)
export function listing({ site, title, brand, price, currency, url, image, material, size, color, condition, description }) {
  const fabrics = fabricsIn(material || `${title} ${description || ""}`)
  const amount = Number.parseFloat(String(price ?? "").replace(/[^\d.]/g, ""))
  return {
    site, title: title || "Untitled", brand: brand || null, size: size || null, condition: condition || null,
    price: Number.isFinite(amount) ? amount : null, currency: currency || "USD", url: https(url), image: https(image), fabrics,
    fabricListed: !!material || /\d\s*%\s*\p{L}/u.test(description || ""),
    colors: colors(title, color),
  }
}

// ---- eBay
export function ebay(cfg, fetcher = fetch) {
  const root = cfg.ebaySandbox ? "https://api.sandbox.ebay.com" : "https://api.ebay.com"
  let token, expires = 0
  const get = async (where, extra) => {
    if (Date.now() > expires) {
      const r = await fetcher(`${root}/identity/v1/oauth2/token`, {
        method: "POST",
        headers: { authorization: `Basic ${Buffer.from(`${cfg.ebayId}:${cfg.ebaySecret}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "client_credentials", scope: "https://api.ebay.com/oauth/api_scope" }),
        signal: AbortSignal.timeout(15000),
      })
      if (!r.ok) throw new Error(`eBay sign-in failed (${r.status})`)
      const t = await r.json()
      token = t.access_token
      expires = Date.now() + (t.expires_in - 60) * 1000
    }
    const headers = { authorization: `Bearer ${token}`, "x-ebay-c-marketplace-id": "EBAY_US" }
    if (cfg.ebayCampaign) headers["x-ebay-c-enduserctx"] = `affiliateCampaignId=${cfg.ebayCampaign}`
    const r = await fetcher(root + where, { headers, signal: AbortSignal.timeout(15000), ...extra })
    if (!r.ok) throw new Error(`eBay search failed (${r.status})`)
    return r.json()
  }
  return async (q) => {
    // 11450 is clothing, shoes and accessories; the three conditions are eBay's pre-owned grades.
    const found = await get(`/buy/browse/v1/item_summary/search?${new URLSearchParams({ q: q.slice(0, 100), category_ids: "11450", filter: "conditionIds:{2990|3000|3010}", limit: String(MOST) })}`)
    const items = found.itemSummaries || []
    // The search result has no brand or fabric, so open each listing's details.
    const more = new Map()
    const queue = items.slice(0, DETAILS)
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let i; (i = queue.shift()); )
        await get(`/buy/browse/v1/item/${encodeURIComponent(i.itemId)}`).then((d) => more.set(i.itemId, d), () => {})
    }))
    return items.filter((i) => more.has(i.itemId)).map((i) => {
      const d = more.get(i.itemId)
      const said = (re) => d.localizedAspects?.filter((a) => re.test(a.name)).map((a) => a.value).join(", ")
      return listing({
        site: "eBay", title: i.title, brand: d.brand || said(/^brand$/i), price: i.price?.value, currency: i.price?.currency,
        url: i.itemAffiliateWebUrl || i.itemWebUrl, image: i.image?.imageUrl, condition: i.condition,
        material: [d.material, said(/^(?:(?:outer|upper|shell)?\s*(?:material|fabric)|fabric type|lining material)$/i)].filter(Boolean).join(", "),
        size: d.size || said(/^size$/i), color: d.color || said(/^colou?r$/i), description: d.shortDescription,
      })
    })
  }
}

// ---- Affiliate product feeds: one CSV or tab-separated file per site, named after the site
const COLUMNS = {
  title: ["title", "name", "productname"], brand: ["brand", "manufacturer", "designer", "brandname"],
  price: ["saleprice", "currentprice", "searchprice", "price"], currency: ["currency", "currencycode"],
  url: ["link", "producturl", "url", "buyurl", "awdeeplink", "trackinglink"], image: ["imagelink", "imageurl", "image", "merchantimageurl"],
  material: ["material", "materials", "fabric", "composition"], size: ["size"], color: ["color", "colour"],
  condition: ["condition"], description: ["description", "productdescription"],
}
export async function* rows(stream, sep) {
  let cell = "", row = [], quoted = false, wasQuote = false
  for await (const chunk of stream)
    for (const c of chunk) {
      if (quoted) {
        if (c === '"') { quoted = false; wasQuote = true } else cell += c
      } else if (c === '"' && (wasQuote || cell === "")) {
        if (wasQuote) cell += '"'
        quoted = true; wasQuote = false
      } else if (c === sep) { row.push(cell); cell = ""; wasQuote = false }
      else if (c === "\n") {
        row.push(cell.replace(/\r$/, "")); yield row
        row = []; cell = ""; wasQuote = false
      } else { cell += c; if (c !== "\r") wasQuote = false }
    }
  if (cell || row.length) yield [...row, cell]
}
export function feed(file) {
  const site = path.basename(file).replace(/\.\w+$/, "").replace(/_/g, " ")
  return async (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const out = []
    let at
    for await (const row of rows(fs.createReadStream(file, "utf8"), /\.(tsv|txt)$/i.test(file) ? "\t" : ",")) {
      if (!at) {
        const heads = row.map((h) => h.toLowerCase().replace(/[^a-z]/g, ""))
        at = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, names.map((n) => heads.indexOf(n)).filter((i) => i >= 0)]))
        if (!at.title.length || !at.url.length) throw new Error(`${site}: the feed needs a title and a link column`)
        continue
      }
      const v = Object.fromEntries(Object.entries(at).map(([k, is]) => [k, is.map((i) => row[i]?.trim()).find(Boolean)]))
      const all = [v.title, v.brand, v.color, v.size, v.description].join(" ").toLowerCase()
      if (!words.every((w) => all.includes(w)) || /^new$/i.test(v.condition || "")) continue
      const code = /\b([A-Z]{3})\b/.exec(v.price || "")?.[1]
      out.push(listing({ site, ...v, currency: v.currency || code }))
      if (out.length >= MOST) break
    }
    return out
  }
}

export function sources(cfg = settings()) {
  const list = []
  if (cfg.ebayId && cfg.ebaySecret) list.push([cfg.ebaySandbox ? "eBay test listings" : "eBay", ebay(cfg)])
  if (fs.existsSync(cfg.feedDir))
    for (const f of fs.readdirSync(cfg.feedDir).filter((x) => /\.(csv|tsv|txt)$/i.test(x)).sort()) list.push([f.replace(/\.\w+$/, "").replace(/_/g, " "), feed(path.join(cfg.feedDir, f))])
  return list
}

// Every connected site at once. One site failing doesn't hide the others.
export async function search(q, from = sources()) {
  // An empty search only says which sites are connected.
  if (!q) return { sites: from.map(([site]) => ({ site, count: 0, failed: false })), items: [] }
  const done = await Promise.all(from.map(async ([site, run]) => {
    try {
      const items = await run(q)
      return { site, items }
    } catch (e) {
      console.error(`Secondhand search, ${site}: ${e.message}`)
      return { site, items: [], failed: true }
    }
  }))
  // Take turns between sites so one big site doesn't fill the first page.
  const items = []
  for (let i = 0; done.some((d) => i < d.items.length); i++) for (const d of done) if (d.items[i]) items.push(d.items[i])
  return { sites: done.map(({ site, items: l, failed }) => ({ site, count: l.length, failed: !!failed })), items }
}
