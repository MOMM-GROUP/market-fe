// Loads the catalog once at start, from Supabase or from the export files on this computer.
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import zlib from "node:zlib"
import { COLLECTED, COLLECTED_YES, MEASURED } from "./facets.mjs"
import { homeCategory } from "./home.mjs"
import { ownCategory } from "./kinds.mjs"
import { testClaims } from "./supplements.mjs"
import { mergeRepeats } from "./repeats.mjs"
import { mergeSizes } from "./sizes.mjs"
import { colors } from "./values.mjs"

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
    const details = []
    for (let last = ""; ; ) {
      const { rows } = await db.query(
        // "*" so that newer columns, such as maker, are used once the view has them.
        `select * from catalog.preview_products where product_uid > $1 order by product_uid limit $2`,
        [last, PAGE],
      )
      products.push(...rows)
      if (rows.length) {
        // Read in parts, because one query for every product would run into the login's time limit.
        const part = await db.query(
          "select product_uid, field, value from catalog.preview_product_details where product_uid > $1 and product_uid <= $2 and field = any($3) order by product_uid, field",
          [last, rows.at(-1).product_uid, [...DETAIL_FIELDS]],
        )
        for (const row of part.rows) details.push(row)
      }
      if (rows.length < PAGE) break
      last = rows.at(-1).product_uid
    }
    const certifications = (
      await db.query(
        `select site, certification, certifier, data_as_of, evidence_link, scope, certified_product
           from catalog.preview_brand_certifications`,
      )
    ).rows
    // Matches made by brand name alone. The view may not exist yet.
    const { rows: [view] } = await db.query(
      `select coalesce(has_table_privilege(to_regclass('catalog.preview_name_matches'), 'select'), false) as ok`,
    )
    const nameMatches = view.ok
      ? (
          await db.query(
            `select site, brand, certification, certifier, data_as_of, evidence_link, scope, private_only
               from catalog.preview_name_matches`,
          )
        ).rows
      : []
    await db.query("rollback")
    return { origin: "Supabase", products, details, certifications, nameMatches }
  } finally {
    await db.end()
  }
}

function exportFiles() {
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
  // The newest snapshot of each file, such as batch9_products_own_slim_2026-12-28_1234.jsonl.gz.
  const latest = (re) => {
    const kinds = new Map()
    for (const n of names) if (re.test(n) && !/_(uncertain|professional)_/.test(n)) kinds.set(n.replace(/_\d{4}-.*/, ""), n)
    return [...kinds.values()]
  }
  return { newest, read, latest, fixes: () => fixesFrom(names, read) }
}

// Fixes made after a batch was exported, oldest first. The database already has them, so they are only for what is read from files.
export function applyFixes({ products, details }, rows, removed = new Set()) {
  const key = (r) => `${r.product_uid}|${r.field}`
  const last = new Map()
  const claims = []
  const makers = new Map()
  for (const r of rows) {
    if (r.action === "add_claim") claims.push({ product_uid: r.product_uid, field: "claims", value: r.value })
    else if (r.field === "maker") makers.set(r.product_uid, r.action === "set" ? r.value : null)
    else if (r.field && (r.action === "set" || r.action === "remove")) last.set(key(r), r)
  }
  const kept = new Set()
  const out = products.filter((p) => !removed.has(p.product_uid)).map((p) => (kept.add(p.product_uid), makers.has(p.product_uid) ? { ...p, maker: makers.get(p.product_uid) } : p))
  const fixed = [...last.values()].filter((r) => r.action === "set").flatMap((r) => (r.field === "claims" ? [r.value].flat().map((value) => ({ ...r, value })) : [r]))
  return { products: out, details: [...details.filter((d) => !last.has(key(d))), ...fixed, ...claims].filter((d) => kept.has(d.product_uid)) }
}
function fixesFrom(names, read) {
  const at = (n) => /\d{4}-\d{2}-\d{2}_\d{4}/.exec(n)?.[0] || ""
  const rows = names.filter((n) => /^(?:catalog_corrections|batch\d+[a-z]?_(?:detail_changes|bed_sizes|makers))_\d{4}-.*\.jsonl\.gz$/.test(n)).sort((a, b) => (at(a) < at(b) ? -1 : 1)).flatMap(read)
  const removed = names.filter((n) => /^removed_product_uids_.*\.txt$/.test(n)).flatMap((n) => fs.readFileSync(path.join(EXPORT_DIR, n), "utf8").split("\n").map((l) => l.trim()).filter(Boolean))
  return [rows, new Set(removed)]
}
const fromExport = (r) => ({ ...r, name: r.product, product_type: r.type })

// Adds batches that are saved on this computer but not in the database yet. Products already in the database are left as they are.
export function addBatches(raw, batches) {
  const { read, latest, fixes } = exportFiles()
  const known = new Set(raw.products.map((p) => p.product_uid))
  const added = new Map()
  const details = []
  const certifications = [...raw.certifications]
  const certified = new Set(certifications.map((c) => `${c.site}|${c.certification}`))
  for (const batch of batches) {
    // A batch can come in parts, such as batch13a and batch13b.
    const files = (kind) => latest(new RegExp(`^batch${batch}[a-z]?_${kind}_\\d{4}-.*\\.jsonl\\.gz$`))
    const products = files("products(_own|_resold)?_slim").flatMap(read)
    if (!products.length) throw new Error(`No product files for batch ${batch} in ${EXPORT_DIR}.`)
    for (const r of products) {
      if (known.has(r.product_uid)) continue
      added.set(r.product_uid, fromExport(r))
      // The files keep an item's other colors on the product; the database has them with the details.
      if (r.versions) details.push({ product_uid: r.product_uid, field: "versions", value: r.versions })
    }
    for (const file of files("details(_own|_resold)?"))
      for (const d of read(file)) if (added.has(d.product_uid) && DETAIL_FIELDS.has(d.field)) details.push(d)
    // Only B Corp comes from files. Every other certification is checked in the database first.
    for (const c of files("certifications").flatMap(read)) {
      const key = `${c.site}|${c.certification}`
      if (c.certification !== "B Corp" || certified.has(key)) continue
      certified.add(key)
      certifications.push(c)
    }
  }
  const [rows, removed] = fixes()
  const more = applyFixes({ products: [...added.values()], details }, rows.filter((r) => added.has(r.product_uid) && (r.field === "maker" || DETAIL_FIELDS.has(r.field))), removed)
  return { ...raw, products: [...raw.products, ...more.products], details: [...raw.details, ...more.details], certifications }
}

function fromFiles() {
  const { newest, read, latest, fixes } = exportFiles()
  const csv = (re) => (newest(re) ? fs.readFileSync(path.join(EXPORT_DIR, newest(re)), "utf8") : "")
  const hidden = new Set(csv(/^batch1_details_suggest_hide_.*\.csv$/).match(/[a-z0-9.-]+\.[a-z]+:\d+/g) || [])
  const removed = new Set(csv(/^batch1_claims_removed_.*\.csv$/).split("\n").map((l) => l.split(",").slice(0, 3).join()))
  const brandSites = latest(/^batch\d+[a-z]?_products(_own|_resold)?_slim_.*\.jsonl\.gz$/)
    .flatMap(read)
    .filter((r) => !hidden.has(r.product_uid))
    .map(fromExport)
  const sustaimarket = read(newest(/^sustaimarket_products_slim_.*\.jsonl\.gz$/)).map((r) => ({
    ...r,
    name: r.title,
    brand: r.vendor,
    price: r.variants?.[0]?.price ?? null,
    currency: null,
    available: r.variants ? r.variants.some((v) => v.available) : null,
  }))
  // Later files replace earlier values, and the first value of a field is the one used.
  const details = [
    ...latest(/^(batch\d+[a-z]?|sustaimarket)_filters_\d{4}-.*\.jsonl\.gz$/),
    ...latest(/^sustaimarket_where_to_buy_.*\.jsonl\.gz$/),
    ...latest(/^batch\d+[a-z]?_details(_own|_resold)?_\d{4}-.*\.jsonl\.gz$/),
  ].flatMap(read)
  return {
    origin: "export files on this computer",
    ...applyFixes(
      { products: [...brandSites, ...sustaimarket], details: details.filter((d) => d.field !== "claims" || !removed.has(`${d.product_uid},claims,${d.value}`)) },
      ...fixes(),
    ),
    certifications: [],
  }
}

export async function loadRaw() {
  const url = databaseUrl()
  if (url && process.env.MOMM_PREVIEW_SOURCE !== "files") {
    const raw = await fromSupabase(url)
    const batches = (process.env.MOMM_EXTRA_BATCHES || "").match(/\d+/g)
    return batches ? addBatches(raw, batches) : raw
  }
  const raw = fromFiles()
  if (!raw.products.length) throw new Error(`No Supabase login in ${ENV_FILE} and no export files in ${EXPORT_DIR}.`)
  return raw
}

const DETAIL_FIELDS = new Set([
  ...COLLECTED, ...COLLECTED_YES, ...MEASURED, "where_to_buy", "brand_launched", "recommended_age", "piece_count",
  ...  `claims ingredients rating made_in origin_claim packaging_material packaging packaging_recyclable
   packaging_refillable size scent flavor materials color ownership_claim dimensions warnings iso_standards
   handmade_or_batch material_percentages allergens active_ingredients place_of_sourcing barcode filter_group material sizes_available colors_available color_family volume net_weight
   unit_count care directions key_ingredients dishwasher_note leak_resistance_note fabric_weight weight_capacity
   free_of versions other_part_materials shoe_materials shoe_size_scale mattress_height max_watts lumens location_rating pile_height
   testing_mark_claimed lot_test_link certificate_link supplement_facts serving_size other_ingredients sold_through supplement_kind testing_program_claimed`.split(/\s+/),
])

// Checked in order, so narrow groups (pets, babies, beards) come before broad ones (hair, body).
export const CATEGORY_RULES = [
  ["Pets", /\b(dog|cat|pet|puppy|kitten|animal)s?\b/],
  ["Baby and kids", /\b(bab(y|ies)|kids?|child(ren)?('s)?|toddlers?|infants?|diapers?|crib|swaddle|pacifier|nursing|teeth(er|ing)|toys?)\b/],
  ["Period and intimate care", /^(reusable - )?(cup|disc)$|tampon|menstrual|^period|period (cup|under|pant)|feminine|vaginal|panty liner|\bintimate|\bliners\b|menopause supp/],
  ["Shaving and beard", /beard|mustache|shav(e|ing)|razor|ingrown|grooming/],
  ["Mouth care", /tooth|teeth|dental|floss|mouthwash|\boral\b|tongue/],
  ["Sun care", /sunscreen|\bspf\b|self.?tan|after.?sun|sunless/],
  ["Makeup", /makeup|(face|body) paint|mascara|foundation|concealer|\bblush|lipstick|lip (gloss|liner|oil|&)|eye ?shadow|eyeliner|eyebrow|brow gel|lash|bronzer|highlighter|primer|face powder|nail|tinted/],
  ["Vitamins and wellness", /vitamin|supplement|probiotic|omega|magnesium|mineral|enzyme|gummies|softgels?|capsules?|\bcaps\b|tablets|superfood|protein|hydration powder|immune|\bpatch|pain relief|\bcollagen|\bherbal\b|medication/],
  ["Laundry and cleaning", /laundry|detergent|clean(er|ing) ?(brush|concentrate|spray|tablet)?s?$|(purpose|surface|floor|bathroom|glass|toilet|kitchen|swimwear) clean|dish ?(soap|wash)|dryer ball|fabric soft|\bstain\b|disinfect|air (freshener|purif)|^(?!.*(facial|bath)).*sponge|surfactant/],
  // Before food, so a coffee table is furniture.
  ["Furniture", /\b(sofa|couch|(arm|dining|office|lounge|accent|side) ?chair|(coffee|dining|side|end|bedside|console) table|desk|dresser|book(case|shelf)|nightstand|bed ?frame|headboard|ottoman|stool|furniture)s?\b(?!.*(clean|polish|wax|spray|book\b))/],
  ["Food and drink", /\btea\b|coffee|snack|\bfood items?\b|flour|spice|chocolate|baking|\bdough|cheese|honey|cereal|(?<!(body|cleansing|bath) )\bmilk\b(?! (bag|bath))|juice|seasoning/],
  ["Fragrance and candles", /perfume|eau de parfum|cologne|fragrance(?!-free)|candle|aromatherapy|essential oil|diffuser|room.*(spray|mist)|linen.*spray|incense/],
  ["Kitchen and dining", /bottle|tumbler|\bmugs?\b|\bcups?\b|bowl|plate|cutlery|straws?\b|food (storage|wrap)|container|cookware|kitchen|toothpick|nut milk|mason jar|utensil/],
  ["Home and garden", /towel|sheet set|bed ?sheet|fitted sheet|pillow|blanket|bedding|curtain|rug\b|compost|\bbags?\b|toilet paper|gift wrap|fertilizer|seeds\b|garden|\btotes?\b|repellent|zero waste/],
  ["Hair", /\bhair|shampoo|conditioner|scalp|pomade|\bcurl|styling|detangl|heat protectant|dry shampoo/],
  ["Face", /\bfac(e|ial)\b|moistur|serum|toner|cleanser|eye cream|exfoliat|sheet mask|mud mask|night cream|acne|blemish|\blip|skin ?care|scrub mask|retinol/],
  ["Bath and body", /body|bath|soap|lotion|deodorant|antiperspirant|\bhand\b|foot|shower|massage|carrier oil|balm|salve|butter|scrub|wipes?|cotton swab|sanitizer|eczema|scar|cream|\boil\b|after shave/],
  ["Gifts and sets", /\bgift|\bkits?\b|\bsets?\b|collection|bundle/],
  ["Clothing", /shirt|socks?\b|underwear|\bbrief|dress|pants|leggings|jacket|apparel|clothing|vest\b/],
]
// Product types that the general rules would put in the wrong place.
const TYPE_FIXES = [
  ["Makeup", /^(lip stain|beauty sponge|bb cream|cc cream|cuticle oil|eyebrow grooming kit|brow|setting (powder|spray).*)$/],
  ["Face", /^(pimple patch|eye (gel|treatment|wrinkle pad))$/],
  ["Bath and body", /^(body (moisturizer|serum|cleanser|milk)|moisturizing gloves|herbal oil|aftercare|travel size toiletries)$/],
  ["Fragrance and candles", /^(pillow mist|wax warmer|wax melts?)$/],
  ["Laundry and cleaning", /cleaning (essentials )?(set|kit)|dish cleaning|dish cloth|microfiber cloth/],
  ["Home and garden", /duvet|plant grow|washcloth|mattress/],
  ["Kitchen and dining", /^(lid set|dinnerware set|insulated stainless steel)$/],
  ["Period and intimate care", /lubric|^intimacy$/],
  ["Food and drink", /^bagged herb$/],
]
// These say how something is sold, not what it is, so the name is tried first.
const VAGUE_TYPE = /^(sale|accessor(y|ies)|health & beauty|new|all|.*bundles?)$/
const find = (rules, text) => rules.find(([, re]) => re.test(text))?.[0]
// In names, "vitamin" and "mineral" usually describe a cream or makeup rather than a supplement.
const byName = (name) => find(CATEGORY_RULES, name.replace(/\b(multi-?)?(vitamin|mineral)s?\b(?! (gumm|cap|tab|soft))/g, ""))

// "Safe for kids" or "pet-friendly" says who may be near it, not who it is for.
const WHO = "(?:the )?(?:whole |entire )?(?:kids?|bab(?:y|ies)|child(?:ren)?|toddlers?|infants?|pets?|dogs?|cats?|famil(?:y|ies)|girls?|boys?|adults?)"
const AROUND = new RegExp(
  `\\b(?:safe|gentle|suitable|great|perfect|good|ideal|fun|non-?toxic)(?: enough)? (?:for|around|with|on) ${WHO}(?:(?:,| &| and| or|/)+ ?${WHO})*\\b|\\b${WHO}(?:(?: &| and|/) ?${WHO})*[- ](?:safe|friendly)\\b`,
  "g",
)
const withoutAround = (text) => text.replace(AROUND, " ")
// Not "girl" or "boy" alone, which are often part of a brand or shade name.
const FOR_KIDS =
  /bab(y|ies)|kid[sz]?\b|child|toddler|infant|totz|\b(boy|girl)(s'|'s)|\bplay (couch|cube|tent|mat)|footie|rattle|diaper|teeth(er|ing)|nursery|feeding|\bcrib|swaddle|stroller|newborn|soft toy|cuddly toy|toy story|play food|crayons|bebe|plush$|plush (bunny|toy|bear)|(bear|bunny|dog|cat) plush/
// "Black Girl Sunscreen", "Plush towels", "toy-safe lubricant".
const NOT_KIDS = /\bgirls?\b|\bboys?\b|\bblush\b|\bplush|\blube|lubric/

// The shop's own product type is the better clue; the name is used when the type says little.
export function category(rawType, rawName) {
  const type = (rawType || "").trim().toLowerCase()
  const name = withoutAround((rawName || "").toLowerCase())
  if (/tampon|menstrual|vaginal|leakproof.*(brief|underwear|hipster|bikini|boyshort|thong|high.?waist)/.test(name)) return "Period and intimate care"
  const byType = find(TYPE_FIXES, type) || find(CATEGORY_RULES, type)
  return (VAGUE_TYPE.test(type) ? byName(name) || byType : byType || byName(name)) || "Other"
}

// The collected group says which kind of product it is. The finer categories above are kept where they fit in it.
const BEAUTY = ["Bath and body", "Face", "Hair", "Makeup", "Sun care", "Shaving and beard", "Fragrance and candles", "Gifts and sets", "Mouth care", "Period and intimate care"]
const GROUPS = {
  pets: ["Pets"], baby_kids: ["Baby and kids"], period: ["Period and intimate care"], mouth: ["Mouth care"],
  shoes: ["Shoes"], clothing: ["Clothing"], bags: ["Bags and wallets"], jewelry: ["Jewelry"], phone: ["Phones and tech"],
  electronics: ["Phones and tech"], furniture: ["Furniture"], food: ["Food and drink"], supplements: ["Vitamins and wellness"],
  cleaning: ["Laundry and cleaning"], kitchen: ["Kitchen and dining"], craft: ["Crafts"], books: ["Books and paper"],
  games: ["Games and puzzles"],
  home: ["Home and garden", "Fragrance and candles", "Furniture"], beauty: BEAUTY,
}
// Things whose name says plainly what they are, for the categories they are often put in by mistake.
const NAME_FIXES = [
  ["Books and paper", ["Furniture", "Home and garden", "Clothing", "Kitchen and dining", "Vitamins and wellness"], /^(?!.*(?:advent|christmas|countdown|holder|stand|gift set)).*(?:\bcalendars?\b|\bcookbooks?\b)/],
  ["Food and drink", ["Home and garden", "Kitchen and dining", "Other"], /\bnori\b/],
  // PET is also a plastic.
  ["Kitchen and dining", ["Pets"], /\brecyclable pet\b|\bpet (?:juice|plastic|clear) /],
  ["Kitchen and dining", ["Home and garden", "Other"], /\b(?:cookie|baking|jelly roll) sheets?\b|\bsheet pans?\b|\bparchment (?:paper|sheets?|rounds?|and sheet pan)|baking parchment/],
  ["Home and garden", ["Furniture", "Kitchen and dining", "Jewelry", "Phones and tech", "Other"], /(?<!o'|o )clocks?\b(?!.*(palette|polish))/],
  ["Home and garden", ["Kitchen and dining", "Other"], /\bvases?\b(?!\))|\bflower ?pots?\b|\bplanters?\b/],
  ["Clothing", ["Shoes"], /\b(sweater|sweatshirt|hoodie|t-?shirt|bralette)s?\b|\bpants\b|\bslip dress|\bhipster\b/],
  // Maple Landmark's kitchen boards sit with its toys.
  ["Kitchen and dining", ["Baby and kids"], /^(?!.*\b(?:play|toy|kids?|baby|toddler|pretend)\b).*\b(?:cutting boards?|handle board|tavern board|salad servers|spaghetti measure|toast tongs|herb stripper|tap handle|wine glass holder)\b/],
  ["Home and garden", ["Baby and kids"], /\bbird stop\b/],
  ["Home and garden", ["Jewelry"], /\btool ?box\b|\btaper holder\b|\bsimmer pot\b|\bmess tray\b|\bkeepsake box\b/],
  ["Fragrance and candles", ["Jewelry"], /\bcologne\b|\bfragrance\b/],
  ["Games and puzzles", ["Jewelry"], /\ble puzz\b/],
  // One pet brand also sells clothes for people.
  ["Clothing", ["Pets"], /^(?!.*\b(?:dog|cat|pet|puppy) (?:sweater|sweatshirt|t-?shirt|hoodie|pajamas|coat|rugby)).*\b(?:sweatshirt|animal hoodie|(?:studio|thermal) tee|(?:heart|animal) t-shirt|pajamas|(?:long|short) pjs)\b/],
  ["Hair", ["Mouth care", "Other"], /\btooth\b.*\bcombs?\b|\b(hair|pick|wood|bamboo) combs?\b/],
]
// The same, where the shop's own type says it. Checked against "type | name".
const TYPE_AND_NAME_FIXES = [
  ["Vitamins and wellness", ["Clothing"], /^[^|]*\b(?:phyto-?caps|capsules|softgels|gummies)\b/],
  ["Baby and kids", ["Phones and tech", "Clothing", "Food and drink", "Furniture", "Shoes"], /^(?:scooter|spares)\b|^[^|]*\bboard games?\b|\bjigsaw puzzle\b/],
  ["Makeup", ["Clothing", "Phones and tech"], /^(?:gel nail polish|nail care|base coats?|effect coats?)\b/],
  ["Face", ["Clothing", "Food and drink"], /\blip (?:oil|balm|butter|elixir)\b/],
  ["Mouth care", ["Food and drink"], /\b(?:toothpaste|zahnpasta)\b/],
  ["Kitchen and dining", ["Food and drink"], /\bnut milk bags?\b/],
  ["Home and garden", ["Food and drink", "Other", "Kitchen and dining"], /\bpotting (?:mix|soil)\b|\bplant grow kit\b|\b(?:organic )?fertilizer\b/],
  ["Food and drink", ["Bags and wallets"], /\brice heat & eat\b/],
]
const PET = /\b(?:pets?|dogs?|cats?|pupp(?:y|ies)|canine|feline|equine|horses?|dawg|k9|paws?)\b/
const BABY_CARE = /\bteeth|^(?=.*\bbab(?:y|ies)\b).*\b(?:oil|powder|lotion|cream|wash|balm|wipes?|shampoo|spray)\b/
const SNACK = /^(?!.*(?:extract|\w*powder|capsules|pre-?workout)).*\b(?:bars?|cookies?|coffee|popcorn|sweetener|creamer|wafers?|snacks?|jerky|sticks? of honey|tea bags?|energy drink|sparkling|cans?)\b/
export function grouped(groups, own, name = "", type = "") {
  // A product can be in two groups. Pets and babies come first, as they do above.
  // "baby_kids" may only come from a phrase or a brand name. Then the product's other group is the right one.
  const all = [groups || []].flat()
  const full = name.toLowerCase().replace(/’/g, "'")
  const plain = withoutAround(full)
  const kids = all.length < 2 || FOR_KIDS.test(plain) || (plain === full && !NOT_KIDS.test(plain))
  // Kids' vitamins and drink mixes belong with the supplements, where the testing and serving filters are. Bars and snacks stay food.
  const group = all.includes("supplements") && (!all.includes("pets") || !PET.test(`${full} ${type}`.toLowerCase().replace(/horse chestnut|black cat|cat.?s claw/g, ""))) && !(all.includes("baby_kids") && BABY_CARE.test(full)) && !(all.includes("food") && SNACK.test(full))
    ? "supplements"
    : Object.keys(GROUPS).find((g) => all.includes(g) && (g !== "baby_kids" || kids))
  const found = !group || GROUPS[group].includes(own) ? own : GROUPS[group][0]
  const both = `${type.toLowerCase()} | ${full}`
  return (NAME_FIXES.find(([, from, re]) => from.includes(found) && re.test(full)) || TYPE_AND_NAME_FIXES.find(([, from, re]) => from.includes(found) && re.test(both)))?.[0] || found
}

const NAMES = { "the honest company": "The Honest Company", "organic cotton mart": "Organic Cotton Mart" }
function brandName(name) {
  if (!String(name ?? "").trim()) return null
  const clean = String(name).trim().replace(/,?\s+(LLC|Inc\.?|Ltd|PBC)$/, "")
  return NAMES[clean] || clean
}

function shorten(quote) {
  const parts = String(quote).split(/(?<=[.!;])\s+|\n/)
  const best = parts.find((s) => /made in|manufactured in|formulated/i.test(s)) || parts[0]
  return best.length < 190 ? best : best.slice(0, 180).replace(/\s\S*$/, "") + "…"
}

// The same words, ignoring case and punctuation.
const plain = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
// "Bathroom Cleaner Starter Set" and "Bathroom Cleaner Tablet Refills" are both close to "Bathroom Cleaner",
// but the certifier may not have covered them, so a close name is only a possible match.
const withoutPack = (name) => plain(name).replace(/ (starter set|tablet refills|refills)$/, "")

// Other colors or styles of one item. The export files keep them with the product, the database with its details.
function withVersions(details, fromFile, uid) {
  const { versions: saved, ...rest } = details
  const versions = [saved ?? fromFile ?? []].flat().filter((v) => v?.name)
  if (versions.length < 2) return rest
  // Under one shared name, a color word in it says nothing about each version.
  const shared = new Set(versions.map((v) => v.name)).size === 1
  const color = shared ? 0 : versions.filter((v) => colors("", v.name).length).length
  return {
    ...rest,
    version_kind: color >= versions.length * 0.75 ? "Color" : color ? "Color or style" : "Style",
    versions: versions.map(({ product_uid, ...v }) => (product_uid === uid ? { ...v, own: true } : v)),
  }
}

// Eyewear and sports gear come from many groups, so they are picked out before the home categories are read.
function placed(found, name, type, details) {
  const own = ownCategory(found, name, type, details)
  return own === found ? homeCategory(found, name, type, details) : own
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
  // Shops whose pages were read for the programs each product names. There, a program that only a mark names is text from the whole shop.
  const siteOf = (uid) => uid.slice(0, uid.lastIndexOf(":"))
  const read = new Set([...details].filter(([, d]) => d.supplement_kind || d.testing_program_claimed).map(([uid]) => siteOf(uid)))
  for (const [uid, d] of details) {
    // Store banners and lines about other products aren't this product's claim, so its page doesn't repeat them.
    const claims = testClaims(d.testing_mark_claimed, read.has(siteOf(uid)) ? d.testing_program_claimed || [] : null)
    delete d.testing_program_claimed
    if (claims.length) d.testing_mark_claimed = claims
    else delete d.testing_mark_claimed
  }
  const certs = new Map()
  const named = new Map()
  const close = new Map()
  for (const c of raw.certifications) {
    if (/^named product/i.test(c.scope || "")) {
      // Covers one named product, not the brand, so it only goes on a product with exactly that name.
      if (plain(c.certified_product)) {
        named.set(`${c.site}|${plain(c.certified_product)}|${c.certification}`, c)
        close.set(`${c.site}|${withoutPack(c.certified_product)}|${c.certification}`, c)
      }
      continue
    }
    if (!certs.has(c.site)) certs.set(c.site, [])
    certs.get(c.site).push(c)
  }
  const possible = new Map()
  for (const c of raw.nameMatches || []) {
    if (/^named product/i.test(c.scope || "")) continue
    const key = `${c.site}|${c.brand}`
    if (!possible.has(key)) possible.set(key, new Map())
    possible.get(key).set(c.certification, c) // one entry per certification
  }
  const namedTypes = [...new Set([...named.values()].map((c) => c.certification))]
  const products = raw.products.map((p) => {
    // Some certified companies are shops that also sell other makers' goods.
    // The shop's certification says nothing about those goods, so it isn't shown on them.
    const resold = p.sold_for_other_maker === true
    const site = p.product_uid.slice(0, p.product_uid.lastIndexOf(":"))
    const sustaimarket = /sustaimarket/i.test(site) || /sustaimarket/i.test(p.source || "")
    const out = {
      // A neutral id, so page addresses don't show where a product came from.
      id: crypto.createHash("sha256").update(p.product_uid).digest("hex").slice(0, 16),
      uid: p.product_uid,
      name: p.name || "Untitled product",
      brand: resold ? brandName(p.maker) : brandName(p.brand),
      soldBy: resold ? brandName(p.brand) : null,
      from: sustaimarket ? "Sustaimarket" : "Brand sites",
      category: placed(
        grouped(details.get(p.product_uid)?.filter_group, category(p.product_type, p.name), p.name || "", p.product_type || ""),
        p.name || "", p.product_type, details.get(p.product_uid),
      ),
      type: String(p.product_type || "").trim() || null,
      // Sustaimarket is closing and gives no currency, so its prices would mislead.
      // A price of 0 means it was missing, not free.
      price: sustaimarket ? null : Number(p.price) || null,
      currency: p.currency || null,
      // Its own stock, which says nothing about the shops linked instead.
      available: sustaimarket ? null : p.available,
      url: p.source_url,
      date: p.collected_at ? new Date(p.collected_at).toISOString() : null,
      images: (p.image_urls || []).map((i) => (typeof i === "string" ? i : i.url)).filter(Boolean),
      details: withVersions(details.get(p.product_uid) || {}, p.versions, p.product_uid),
      certifications: sustaimarket || resold ? [] : certs.get(site) || certs.get(p.source) || [],
      productCertifications:
        sustaimarket || resold ? [] : namedTypes.map((t) => named.get(`${site}|${plain(p.name)}|${t}`)).filter(Boolean),
    }
    // Sustaimarket is closing, so it is never offered as a place to buy.
    const shops = [out.details.where_to_buy || []].flat().filter((s) => /^https:\/\//.test(s?.url || "") && !/sustaimarket/i.test(s.url + s.seller))
    delete out.details.where_to_buy
    if (!shops.length && !sustaimarket && /^https:\/\//.test(out.url || ""))
      shops.push({ seller: out.soldBy || out.brand || "the brand", seller_type: resold ? "retailer" : "brand", url: out.url })
    out.shops = shops
    // Kept apart from certifications, so they never reach the badges or the certification filter.
    out.possibleMatches = resold
      ? []
      : [...(possible.get(`${site}|${p.brand}`) || possible.get(`${p.source}|${p.brand}`) || new Map()).values()]
    if (!sustaimarket && !resold)
      for (const t of namedTypes) {
        const c = close.get(`${site}|${withoutPack(p.name)}|${t}`)
        if (c && !out.productCertifications.some((x) => x.certification === t)) out.possibleMatches.push({ ...c, close_name: true })
      }
    return out
  })
  // Products with photos and details first, so the shop opens on the most complete ones.
  const points = new Map(products.map((p) => [p, score(p)]))
  const { compare } = new Intl.Collator("en")
  products.sort((a, b) => points.get(b) - points.get(a) || compare(a.name, b.name))
  return { origin: raw.origin, loadedAt: new Date().toISOString(), products: mergeRepeats(mergeSizes(products)), byId: new Map(products.map((p) => [p.id, p])) }
}
const score = (p) => (p.images.length ? 1 : 0) + Math.min(Object.keys(p.details).length, 8)

export const certName = (c) =>
  c.certification === "B Corp"
    ? "Certified B Corp"
    : c.certification === "USDA Organic"
      ? "USDA Organic operation"
      : c.certification
