// Turns a catalog product into the short record the values map, quiz and filters use.
import { facets, isShoe } from "./facets.mjs"

// Which evidence counts for what is in public/rules.js. This file only decides which evidence a product has.

const COLOR_WORDS = {
  black: "#1b1b1d", charcoal: "#3f4347", grey: "#8d9196", gray: "#8d9196", silver: "#bfc3c7", white: "#ffffff",
  offwhite: "#f4efe3", cream: "#f3e7cd", ivory: "#f6eedb", porcelain: "#efece6", cloud: "#e6e8e8", beige: "#d9c4a0",
  sand: "#d8c19a", tan: "#c69c6d", brown: "#7a5033", cocoa: "#6d4a38", clay: "#b8755a", terracotta: "#b8603f",
  rust: "#a4502f", red: "#c22a2f", burgundy: "#6e1f2f", coral: "#f0725c", peach: "#f6b48f", orange: "#e98532",
  butter: "#f5e2a0", lemon: "#f4e04d", yellow: "#f2c833", mustard: "#c9982b", gold: "#c9a24a", olive: "#77773a",
  sage: "#a3ad8a", mint: "#a8dcc0", green: "#4c8b57", emerald: "#12805c", teal: "#1f7f83", turquoise: "#3cbcc0",
  seafoam: "#9fd8c4", seaglass: "#a9cfc0", blue: "#3b6fb6", navy: "#1f2d4f", sapphire: "#1f4aa0", sky: "#93c4e6",
  periwinkle: "#99a5dc", purple: "#77499c", amethyst: "#8a62b0", lavender: "#b9a6d8", lilac: "#c5a9d6",
  mauve: "#a9808f", plum: "#6b3357", pink: "#ee9dba", fuchsia: "#cf2f86", rose: "#d98a93", blush: "#ebbdb4",
  nude: "#dbb59b", copper: "#b06a43", bronze: "#93683b", jade: "#4fa07f",
}
const COLOR_PHRASES = {
  "bubblegum pink": "#f78fb8", "terracotta brown": "#a15d43", "himalayan pink": "#e8a9a0", "volcanic black": "#262527",
  "seafoam green": "#9fd8c4", "bright coral": "#ff6f55", "light yellow": "#f8eb9f", "desert blush": "#d8a08c",
  "pastel pink": "#f6c9d5", "light brown": "#b08a65", "light green": "#b6d7a6", "olive green": "#77773a",
  "dark brown": "#4d3323", "dark green": "#2a5a3c", "sage green": "#a3ad8a", "lime green": "#a6cf3f",
  "dusty pink": "#cf9a9b", "dusty rose": "#c28586", "light pink": "#f7cdd8", "light blue": "#b2d3ea",
  "light grey": "#cfd2d4", "ocean blue": "#2a6e9c", "mist grey": "#bcc3c6", "cool grey": "#a3a9b1",
  "warm grey": "#a89f94", "dark blue": "#22386b", "dark grey": "#55595d", "rose gold": "#c98d7b",
  "baby blue": "#bcd9ee", "hot pink": "#ec3b8b", "red clay": "#a9553f", "sky blue": "#93c4e6",
  "off white": "#f4efe3", "dawn sky": "#e5b7b0",
}
// Longest phrase first, so "bubblegum pink" wins over "pink".
const PHRASES = Object.keys(COLOR_PHRASES).sort((a, b) => b.length - a.length)

const list = (v) => (v == null ? [] : [v].flat().map(String))
const text = (v) => list(v).join(", ")

export function colors(name, stated) {
  // Without a color field, only a clear ending such as "Brief in Sage Green" counts.
  const from = list(stated).length ? list(stated) : [/\bin ([A-Z][\w ]+)$/.exec(name || "")?.[1] || ""]
  const found = new Map()
  for (const part of from.flatMap((s) => s.split(/[;/|&]| - /))) {
    const label = part.trim()
    const low = label.toLowerCase()
    const phrase = PHRASES.find((k) => low.includes(k))
    const word = (low.match(/[a-z]+/g) || []).filter((w) => Object.hasOwn(COLOR_WORDS, w)).at(-1)
    const hex = COLOR_PHRASES[phrase] || COLOR_WORDS[word]
    if (hex && label.length < 40) found.set(label, hex)
  }
  return [...found]
}

const FIBERS = [
  ["cotton", /cotton/], ["silk", /\bsilk/], ["wool", /\bwool/], ["linen", /linen|flax/], ["hemp", /hemp/],
  ["bamboo", /bamboo/], ["viscose, modal or lyocell", /lyocell|tencel|modal|viscose|rayon/], ["polyester", /polyester|\bpoly\b/],
  ["nylon", /nylon|polyamide/], ["elastane", /elastane|spandex|lycra|\belastic\b/], ["silicone", /silicone/],
  ["wood", /\bwood(?!.*pulp)|timber/], ["steel", /stainless/], ["glass", /\bglass/],
  ["plastic", /plastic(?![- ]free)|polypropylene|\btpe\b|\bpet\b/],
]
// Words that also mean other things in a sentence ("button down"), so they only count next to a percentage.
const BESIDE_PERCENT = [
  ["acrylic", /acrylic/], ["alpaca", /alpaca/], ["cashmere", /cashmere/], ["down", /\bdown\b/], ["leather", /leather|shearling|suede/],
  ["bison", /bison(?! down)/], ["ramie", /ramie/], ["olefin", /olefin/], ["polyurethane", /polyurethane/],
]
// A plain material name from the collected list: "organic cotton" and "recycled cotton" are both cotton.
const plainMaterial = (m) => {
  const s = m.toLowerCase().replace(/^(organic|recycled|reclaimed|merino|natural) /, "")
  if (/bamboo/.test(s)) return "bamboo"
  if (/^(suede|nubuck|cowhide|deerskin|horsehide|sheepskin|shearling|shearling or sheepskin|(full|top)[- ]grain leather)$/.test(s)) return "leather"
  if (/^(viscose|modal|lyocell)$/.test(s)) return "viscose, modal or lyocell"
  if (s === "crepe rubber") return "rubber"
  return s === "stainless steel" || s === "carbon steel" ? "steel" : s
}
export const materialNames = (v) => [...new Set(list(v).map(plainMaterial))].sort()
const stated = (materials, percentages) =>
  `${text(percentages)} ; ${text(materials)}`
    .toLowerCase()
    .replace(/packaging:.*|free (?:of|from)[^.;\n]*|(silicone|plastic|latex|polyester|nylon)[- ]free/g, "")
const fibers = (s) => FIBERS.filter(([, re]) => re.test(s)).map(([k]) => k)
const fibersIn = (share) => [...FIBERS, ...BESIDE_PERCENT].filter(([, re]) => re.test(share)).map(([k]) => k)
// Shell and lining are often listed one after the other, so each part has to reach 100 by itself.
function addsUp(shares) {
  let sum = 0
  for (const n of shares) {
    if (sum >= 99) sum = 0
    sum += n
    if (sum > 101) return false
  }
  return sum >= 99
}
// Everything a product is made of, or null unless the percentages cover all of it and no other material is named.
// others: the percentages of each other part, such as its lining or trim. A lining listed only as "fleece" or "cotton" could hold anything.
// Shops often leave out part of another color's percentages, so those only have to name their fibers.
function partFibers({ part, percentages }) {
  const shares = list(percentages)
  if (/lining|filling|insulation/i.test(part) && shares.some((s) => /\d\s*%/.test(s)))
    return shares.every((s) => /\d\s*%/.test(s)) ? madeOf(null, shares) : null
  const found = shares.map((s) => (/\d\s*%/.test(s) ? fibersIn(s.toLowerCase()) : saidAll(s)))
  return found.some((f) => !f.length) ? null : found.flat()
}
export function madeOf(materials, percentages, others = []) {
  const parts = list(percentages).flatMap((s) => s.toLowerCase().split(/[,;/|&+]/)).filter((s) => /\d\s*%/.test(s))
  if (!addsUp(parts.map((s) => Number(/(\d+(?:\.\d+)?)\s*%/.exec(s)[1]))) || parts.some((s) => fibersIn(s).length !== 1)) return null
  const more = others.map(partFibers)
  if (more.includes(null)) return null
  const known = new Set([...parts.flatMap(fibersIn), ...more.flat()])
  return fibers(stated(materials, percentages)).every((k) => known.has(k)) ? [...known].sort() : null
}
// Without percentages, only words such as "100% organic cotton" or "all cotton" say that nothing else is in it.
const KINDS = "organic|certified|gots|natural|recycled|pure|virgin|pima|supima|egyptian|turkish|merino|mulberry|combed|ring-?spun|american|usa|us|grown|undyed|unbleached|european|french|belgian|soft|premium"
const ALL_OF = new RegExp(`(?:\\b100 ?% (?:(?:${KINDS})[ -]){0,4}|\\b(?:all|pure)[ -](?:organic )?)(cotton|linen|flax|wool|silk|hemp|bamboo|polyester|nylon|cashmere|alpaca)\\b(?!(?:[ -]\\w+)?[ -](?:crotch|gusset|lin(?:ing|ed)|trim|thread|cover|filling|straps?|cord|wicks?|handles?|string)\\b)`, "gi")
const saidAll = (s) => [...new Set([...s.matchAll(ALL_OF)].flatMap((m) => fibersIn(m[1].toLowerCase())))]
// Cloth is often a blend, so its name alone doesn't say what else is in it. Bamboo is also a wood, so it only counts in clothes.
const CLOTH = new Set(["cotton", "linen", "hemp", "wool", "silk", "viscose, modal or lyocell", "polyester", "nylon", "elastane", "acrylic", "cashmere", "alpaca"])
const isCloth = (m, category) => CLOTH.has(m) || (m === "bamboo" && /^(Clothing|Shoes|Baby and kids|Period and intimate care)$/.test(category))
const SYNTHETIC = /polyester|nylon|polyamide|acrylic|elastane|spandex|lycra|polypropylene|polyurethane|olefin|\d%\s*poly\b/
export const hasSynthetic = (materials, percentages) => SYNTHETIC.test(stated(materials, percentages))

// These are about one product, so a company-wide record never counts for them.
const PRODUCT_CERTIFICATES = [["epa", /^EPA Safer Choice/i], ["nsfsport", /^NSF Certified for Sport/i]]
const CERTIFICATES = [
  ["usda", /^USDA Organic/i], ["bcorp", /^B Corp/i], ["madesafe", /^MADE SAFE/i],
  ["ewg", /^EWG Verified/i], ["gots", /^(GOTS|Global Organic Textile)/i], ["peta", /^PETA/i],
]
function evidence(p) {
  const d = p.details
  const found = new Set()
  for (const c of p.productCertifications) for (const [k, re] of PRODUCT_CERTIFICATES) if (re.test(c.certification)) found.add(k)
  for (const c of p.certifications) for (const [k, re] of CERTIFICATES) if (re.test(c.certification)) found.add(k)
  const packaging = text(d.packaging_material).toLowerCase()
  if (/\bfsc\b/i.test([packaging, text(d.materials), text(d.packaging)].join(" "))) found.add("fscsay")
  if (d.packaging_recyclable) found.add("recyclable")
  if (d.packaging_refillable) found.add("refill")
  if (/recycled|\bpcr\b/.test(packaging)) found.add("pkrec")
  const owner = text(d.ownership_claim)
  if (/\b(wom[ae]n|female)/i.test(owner)) found.add("women")
  if (/indigenous/i.test(owner)) found.add("indigenous")
  if (/family/i.test(owner)) found.add("family")
  if (/veteran/i.test(owner)) found.add("veteran")
  if (/\bblack\b/i.test(owner)) found.add("black")
  if (/lgbt/i.test(owner)) found.add("lgbt")
  if (d.testing_mark_claimed) found.add("testsay")
  return [...found]
}

function rating(r) {
  const count = Number(r?.count)
  const average = (Number(r?.average) / (Number(r?.scale) || 5)) * 5
  return count > 0 && average > 0 && average <= 5 ? [Math.round(average * 10) / 10, count] : null
}

// The brand's own launch or founding date, as a number such as 2025.75. Never the date it was collected.
function launched(v) {
  const [, year, month] = /^(\d{4})(?:-(\d{2}))?/.exec(String(v ?? "")) || []
  return year ? Number(year) + (Number(month || 1) - 1) / 12 : null
}

// Claims written in the product's own name, such as "Vegan, Paraben & Sulfate Free".
const FREE = {
  paraben: "paraben-free", sulfate: "sulfate-free", phthalate: "phthalate-free", silicone: "silicone-free", gluten: "gluten-free",
  bpa: "BPA-free", pfas: "PFAS-free", ptfe: "PTFE-free", "palm oil": "palm-oil-free", plastic: "plastic-free", fragrance: "fragrance-free", cruelty: "cruelty-free",
}
// In a list, "free" can come after several other words, but only other things to leave out.
const LISTED = `(?:${Object.keys(FREE).join("|").replaceAll(" ", "[- ]")}|pfoa|soy|dairy|sugar|alcohol|dye|oil|talc|aluminum|gmo|nut|latex|toxin|chemical)s?`
const IN_NAME = [
  ...Object.entries(FREE).map(([word, claim]) => {
    const w = `(?<!(?:synthetic|artificial)[- ])\\b${word.replace(" ", "[- ]")}s?`
    return [claim, new RegExp(`${w}(?:(?:[\\s,&/+-]|\\band\\b|\\bor\\b)+${LISTED})*[- ]free\\b|\\b(?:no|without) ${word}s?\\b`, "i")]
  }),
  ["unscented", /\bunscented\b/i],
  ["non-GMO", /\bnon[- ]?gmo\b/i],
  // "Vegan leather" or "vegetarian capsules" describe one part, not the whole product.
  ...["vegan", "vegetarian"].map((w) => [w, new RegExp(`(?<!\\b(?:non|not)[- ])\\b${w}\\b(?! (?:v?caps|capsule|softgel|leather|collagen|keratin|silk|suede|down)s?)`, "i")]),
]
export const nameClaims = (name) => IN_NAME.filter(([, re]) => re.test(name || "")).map(([claim]) => claim)
// A listing that names one of these isn't counted as vegan, or as vegetarian for the first group, whatever else it says.
const NOT_IF = " (?:free|alternative|substitute|booster|boosting)"
const KILLED = "snail|fish oil|krill|cod liver|gelatin|tallow|carmine|cochineal|(?:hydrolyzed|marine|bovine) collagen"
const TAKEN = "beeswax|cera alba|lanolin|propolis|royal jelly|bee pollen|goat'?s? milk|(?<!(?:steel|glass|rock|on|for) )wool"
const names = (words) => new RegExp(`(?<!(?:vegan|vegetarian|no|without|not|faux) )\\b(?:${words})\\b(?!${NOT_IF})`, "i")
const FROM_KILLED = names(KILLED)
const ANIMAL_IN_LIST = names(`${KILLED}|${TAKEN}|honey|(?<!lime )pearl`)
// In a name, honey and pearl are usually a shade, scent or flavor, so they need more to go on.
const ANIMAL_IN_NAME = names(`${KILLED}|${TAKEN}|(?:manuka|raw) honey|pearl (?:powder|extract)|collagen with (?:black )?pearl`)
const ANIMAL_MATERIAL = /^(leather|suede|wool|merino wool|cashmere|alpaca|silk|down|beeswax)$/i
function trueClaims(claims, name, ingredients, materials) {
  const animal = materials.some((m) => ANIMAL_MATERIAL.test(m)) || ANIMAL_IN_LIST.test(ingredients) || ANIMAL_IN_NAME.test(name)
  const killed = FROM_KILLED.test(ingredients) || FROM_KILLED.test(name)
  return claims.filter((c) => !(c === "vegan" && animal) && !(c === "vegetarian" && killed))
}

// The diet field repeats some claims in other words.
const DIET_CLAIMS = { vegan: "vegan", vegetarian: "vegetarian", "gluten-free": "gluten-free", "non-gmo": "non-GMO" }
// PTFE and PFOA are two kinds of PFAS, so a listing that rules out only those hasn't ruled out the rest.
const WITHOUT = { PFAS: "PFAS-free", PTFE: "PTFE-free" }
const FAMILY = { gray: "Grey" }
const COUNTRY = { US: "United States", USA: "United States", England: "United Kingdom" }

// The shop's own label, for "Kind of product". In clothing, "Kind of clothing" does this better.
// Labels about a sale, a season or a set say nothing about what the product is.
const NOT_A_KIND = /\b(sale|clearance|past season|outlet|wholesale|bfcm|vault|discontinued|promotional|gwp|limited edition|one of a kind|vintage finds|collections?|(tiktok|preset|custom|value) bundle|bundle (pack|& save)|gift ?cards?)\b|^(new|extra|all|default|adults?|single|seconds?|accessor(y|ies)|bundles?|other)$/i
function kind({ category, type }) {
  if (!type || category === "Clothing" || NOT_A_KIND.test(type)) return null
  // "JEWELRY", "jewelry" and "Jewelry" are one label.
  return /[a-z]/.test(type) && /[A-Z]/.test(type) ? type : type[0].toUpperCase() + type.slice(1).toLowerCase()
}

// True when the name speaks of a fiber, stretch or a blend that the stated materials don't account for, as in "Poly Cotton Tank".
// Linen, silk, hemp and bamboo are left out, because they are also color names. So is a blend that names no fiber, such as "Peanut Blend".
const IN_THE_NAME = [
  ["polyester", /\bpoly(?:ester)?\b/i], ["wool", /(?<!(?:vegan|faux) )\b(?:wool|merino)\b(?![- ](?:like|free))/i], ["nylon", /\bnylon\b/i], ["cashmere", /\bcashmere\b/i],
  ["elastane", /\b(?:spandex|elastane|lycra)\b/i], ["viscose, modal or lyocell", /\b(?:rayon|viscose|modal|lyocell|tencel)\b/i], ["cotton", /\bcotton\b(?! candy)/i],
]
const BLEND = /\bstretch\b|\b(?:tri|cotton|wool|merino|linen|silk|hemp|poly|polyester|rayon|modal|cashmere)[- ]?blend/i
const nameDisagrees = (name, whole, lining) =>
  (/(?<!un)\blined\b/i.test(name) && !lining) ||
  IN_THE_NAME.some(([fiber, re]) => re.test(name) && !whole.includes(fiber)) || (BLEND.test(name) && whole.length < 2)

// Boots are often listed with no material but "Horween Chromexcel" or "Deerskin" in the name.
const LEATHER = /(?<!(?:vegan|faux|no|not|like) )\b(?:leather|suede|nubuck|cowhide|deerskin|horsehide|chromexcel|cxl)\b(?! (?:clean|care|conditioner|polish|balm|cream|alternative))/i
const leatherIn = (p) =>
  /^(Shoes|Bags and wallets|Clothing)$/.test(p.category) && LEATHER.test(p.name) && !/vegan|faux|\b(?:wax|waterproofer|cleaner|polish)\b/i.test(`${p.name} ${p.type}`) && !(p.details.claims || []).includes("vegan") ? ["leather"] : []

// Knowing a shoe's sole, lining or laces doesn't rule out a leather upper. It takes the upper itself, the word vegan,
// one plain statement such as "Wool", or a name that says it, such as "Merino Moccasin".
const UPPER_IN_NAME = /\b(?:wool|merino|hemp|canvas|knit|felt|cotton(?![ -]candy))\b/i
function upperUnknown({ name, details: d }) {
  if ((d.claims || []).includes("vegan") || /\bvegan\b/i.test(name) || UPPER_IN_NAME.test(name)) return false
  const parts = [d.shoe_materials ?? []].flat()
  if (parts.some((x) => x.part === "upper" && list(x.materials).length)) return false
  const said = text(d.materials).trim()
  return !/\bupper/i.test(said) && (parts.length > 0 || !/^(?:[\w%-]+ ?){1,4}$/.test(said))
}

export function valuesRecord(p) {
  const d = p.details
  const claimed = (d.claims || []).map((c) => (c === "organic ingredients" ? "organic" : c))
  const diet = list(d.dietary).map((v) => DIET_CLAIMS[v.toLowerCase()]).filter(Boolean)
  const without = list(d.free_of).map((v) => WITHOUT[v]).filter(Boolean)
  const claims = trueClaims([...new Set([...claimed, ...diet, ...without, ...nameClaims(p.name)])], p.name || "", text(d.ingredients), list(d.material))
  // The upper, lining, insole and sole of a shoe all count. Laces only count when they are leather, or when they are the product.
  const shoeParts = [d.shoe_materials ?? []].flat()
  const madeWith = (parts) => materialNames(parts.flatMap((x) => list(x.materials)))
  const [laces, body] = [madeWith(shoeParts.filter((x) => x.part === "laces")), madeWith(shoeParts.filter((x) => x.part !== "laces"))]
  const onlyLaces = body.length ? laces.filter((m) => m !== "leather" && !body.includes(m)) : []
  const named = [...new Set([...materialNames(d.material), ...body, ...laces, ...leatherIn(p)])].filter((m) => !onlyLaces.includes(m)).sort()
  // Lining, trim and the like count too. Sewing thread doesn't.
  const parts = [d.other_part_materials ?? []].flat().filter((x) => x.part !== "thread")
  const others = [...parts, ...shoeParts.filter((x) => x.part !== "laces").map((x) => ({ part: x.part, percentages: x.materials }))]
  const otherText = others.flatMap((x) => list(x.percentages))
  const partly = list(d.material_percentages).length > 0
  const said = partly ? [] : saidAll(`${p.name} ; ${text(d.materials)}`)
  const all = partly
    ? madeOf([d.materials, d.material].flat(), d.material_percentages, others)
    : said.length && fibers(stated(d.materials)).every((k) => said.includes(k)) && !others.map(partFibers).includes(null) && [...said, ...others.flatMap(partFibers)]
  const found = all && [...new Set([...all, ...named])].sort()
  const disagrees = !!found && found.some((m) => isCloth(m, p.category)) && nameDisagrees(p.name, found, parts.some((x) => /lining/i.test(x.part)))
  const whole = disagrees ? null : found
  // Percentages that leave something out still name some of the materials.
  const o = found || (partly ? [...new Set([...named, ...fibersIn(text([...list(d.material_percentages), ...otherText]).toLowerCase())])].sort() : named)
  const palette = colors(p.name, [...(list(d.colors_available).length ? list(d.colors_available) : list(d.color)), ...(d.versions || []).map((v) => v.name)])
  const record = {
    id: p.id, n: p.name, b: p.brand, by: p.soldBy, c: p.category,
    p: p.price, u: p.price == null ? null : p.currency,
    e: evidence(p), s: claims,
    // The card shows eight colors. The rest are only for the filters.
    k: palette.slice(0, 8), kx: [...new Set(palette.slice(8).map(([, hex]) => hex))],
    cf: list(d.color_family).map((c) => FAMILY[c] || c[0].toUpperCase() + c.slice(1)),
    // ox: 1 when the listing says what all of it is made of, 0 when other materials could be in it. Otherwise o is what the listing names.
    o, ox: whole ? 1 : partly || disagrees || o.some((m) => isCloth(m, p.category)) ? 0 : null, r: rating(d.rating),
    w: COUNTRY[d.made_in] || d.made_in, g: d.place_of_sourcing, pk: text(d.packaging_material).toLowerCase(), h: text(d.handmade_or_batch).toLowerCase(),
    i: text(d.ingredients), t: kind(p), f: facets(p), y: launched(d.brand_launched),
    sy: hasSynthetic([d.materials, d.material].flat().filter((m) => m && !onlyLaces.includes(materialNames(m)[0])), [...list(d.material_percentages), ...otherText]) || null,
    nu: p.category === "Shoes" && o.length && !o.includes("leather") && isShoe(p) && upperUnknown(p) ? 1 : null, // its upper isn't stated
    sh: [...new Set(p.shops.map((s) => s.seller_type))],
  }
  if (p.main) record.m = p.main // the listed product this one belongs to
  if (p.others) record.z = p.others.map((o) => o.id)
  if (p.sizes && !p.main) {
    // The card stands for every size, so it gives the price range and matches filters for any of them.
    record.zn = p.sizes.length
    const prices = p.sizes.filter((s) => s.price != null && s.currency === p.currency).map((s) => s.price)
    if (prices.length) Object.assign(record, { p: Math.min(...prices), pm: Math.max(...prices), u: p.currency })
    if (record.pm === record.p) delete record.pm
    for (const o of p.others)
      for (const [k, v] of Object.entries(facets(o))) if (Array.isArray(v)) record.f[k] = [...new Set([...(record.f[k] || []), ...v])]
  }
  if (d.versions && record.p != null) {
    // Another color can have its own price.
    const prices = [record.p, record.pm ?? record.p, ...d.versions.map((v) => v.price).filter((n) => n > 0)]
    Object.assign(record, { p: Math.min(...prices), pm: Math.max(...prices) })
    if (record.pm === record.p) delete record.pm
  }
  // Empty values are left out: most products have few details, and the list is long.
  for (const k in record) if (record[k] == null || record[k].length === 0 || (k === "f" && !Object.keys(record.f).length)) delete record[k]
  return record
}
