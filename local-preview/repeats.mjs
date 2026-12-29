// Products that are listed twice: a maker's own listing and another shop's listing of the same product,
// or one supplement shop's extra listings of it for partners, subscribers and box deals. Each becomes one card.
import { splitSize } from "./sizes.mjs"

const lower = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’®™©]/g, "")
const words = (s) => lower(s).match(/[a-z0-9]+(?:\.\d+)?/g) || []
// "MRO MaryRuth, LLC" and "MaryRuth Organics" are one maker, but "Dr Organic" isn't "Dr".
const COMPANY = /^(llc|inc|pbc|co|company|corp|the|organics?|nutrition|supplements?|labs?|health|naturals?|foods?|products|vitamins?)$/
const maker = (brand) => {
  const all = words(lower(brand).replace(/^mro /, "").replace(/\(.*/, ""))
  const short = all.filter((w) => !COMPANY.test(w)).join("")
  return short.length > 3 ? short : all.join("")
}

const FILLER = /^(a|an|the|and|with|for|of|in|to|by|organic|supplements?|dietary|vegan|supports?)$/
const wordKey = (name, brand) => {
  const own = new Set(words(brand))
  // "Omega 3-6-7-9" is a name, not a size.
  return [...new Set(words(splitSize(name.replace(/\b\d(?:-\d)+\b/g, (m) => `n${m.replaceAll("-", "n")}`).replace(/\b(\d+(?:\.\d+)?) ?(mg|mcg|iu|billion)\b/gi, "$1$2")).base).filter((w) => !own.has(w) && !FILLER.test(w)).map((w) => w.replace(/(?<=[a-z]{3})s$/, "")))].sort().join(" ")
}
// A listing that states who it is for, its form, strength or flavor is only the same product when the other doesn't say otherwise.
const FORMS = ["capsule", "tablet", "softgel", "gumm", "powder", "liquid|drops|tincture|dropper|spray", "chewable", "bar"]
const WHO = ["\\bkids?|child|toddler|infant", "\\bteens?", "\\bwom[ae]n", "\\bmen\\b|\\bmens\\b", "prenatal", "postnatal|postpartum", "50\\+|55\\+|senior"]
const says = (list, s) => list.filter((x) => new RegExp(x).test(s)).join()
const strengths = (s) => [...new Set([...s.matchAll(/(\d[\d,.]*) ?(mg|mcg|iu|billion)\b/g)].map((m) => m[1].replace(/,/g, "") + m[2]))].sort().join()
const differ = (a, b) => a && b && a !== b
const formOf = (p) => says(FORMS, lower(p.name)) || says(FORMS, lower([p.details.form ?? []].flat().join(" ")))
function sameThing(a, b) {
  const [x, y] = [lower(a.name), lower(b.name)]
  return !differ(formOf(a), formOf(b)) && says(WHO, x) === says(WHO, y) && !differ(strengths(x), strengths(y))
}

// How the shop sells it, which doesn't change what it is.
const DEAL = /\((?:partners|pro ?team[^)]*|copy|tt)\)|\bfor partners\b|\blegionnaire\b|\brequired\b|\bmonthly\b|\bsubscription\b|- box \d+$|\bcase$|\bofficial (?:partner|energy drink) of .*|,? \d+ ?-?(?:pack|ct|count|capsules)\b|\(\d+-?pack\)/g
const codes = (p) => [p.details.barcode ?? []].flat().map((b) => String(b?.barcode ?? b).replace(/\D/g, "").replace(/^0+/, "")).filter((b) => b.length >= 10).sort()
const deal = (p) => words(lower(p.name).replace(DEAL, " ")).join(" ")
const isDeal = (p) => (lower(p.name).match(DEAL) || []).length

// Outside supplements a scent, color or audience makes a different product, so those must not disagree.
const SUPPLEMENT = "Vitamins and wellness"
const fromShop = (p) => p.uid.slice(0, p.uid.lastIndexOf(":"))
const closing = (p) => p.from === "Sustaimarket"
const VARIANTS = [["scent"], ["flavor"], ["color", "colors_available"]]
const values = (p, fields) => fields.flatMap((k) => p.details[k] ?? []).map((v) => words(typeof v === "object" ? v?.original : v).join(" ")).filter(Boolean)
const shared = (a, b) => a.some((x) => b.some((y) => x === y || x.includes(y) || y.includes(x)))
function sameElsewhere(a, b) {
  const said = [codes(a), codes(b)]
  if (said[0].length && said[1].length) return shared(...said)
  for (const fields of VARIANTS) {
    const [x, y] = [values(a, fields), values(b, fields)]
    if (x.length && y.length && !shared(x, y)) return false
    // Sustaimarket lists one scent or color at a time. When the maker's listing names none, it may be another one.
    if (closing(b) && y.length && !x.length && !y.some((v) => words(a.name).join(" ").includes(v))) return false
  }
  if (closing(b)) return true
  const [x, y] = [values(a, ["gender_or_audience"]), values(b, ["gender_or_audience"])]
  // "women" contains "men", so these must be the same word.
  return !(x.length && y.length && !x.some((v) => y.includes(v))) && !differ(splitSize(a.name).size, splitSize(b.name).size)
}

// Takes the listed products and returns them without the repeats. Each repeat gains "main", and its shops go to the one that stays.
export function mergeRepeats(products) {
  const groups = new Map()
  const put = (key, p) => groups.set(key, [...(groups.get(key) || []), p])
  for (const p of products) {
    if (!p.brand) continue
    const brand = maker(p.brand)
    const head = closing(p) ? p.name.split(/ - | \| | – /)[0] : p.name
    const key = wordKey(head, p.brand)
    if (brand && key) put(`name|${brand}|${key}`, p)
    if (p.category === SUPPLEMENT && codes(p).length) put(`code|${brand}|${codes(p).join()}|${deal(p)}`, p)
  }
  // The maker's own listing stays, then another shop's, then Sustaimarket's.
  const rank = (p) => (closing(p) ? 2 : p.soldBy ? 1 : 0)
  for (const [key, all] of groups) {
    if (all.length < 2) continue
    const kept = []
    for (const p of all.filter((p) => !p.main).sort((a, b) => rank(a) - rank(b) || isDeal(a) - isDeal(b))) {
      const main = kept.find((m) => {
        if (key.startsWith("code|")) return true
        // Two listings with one name in the same shop can be two products, so only their barcodes join them.
        if (fromShop(m) === fromShop(p)) return false
        return m.category === SUPPLEMENT && p.category === SUPPLEMENT && m.from !== p.from ? sameThing(m, p) : sameElsewhere(m, p)
      })
      if (!main) kept.push(p)
      else join(main, p)
    }
  }
  return products.filter((p) => !p.main)
}
function join(main, p) {
  p.main = main.id
  // The sizes of a repeat now belong to the one that stays.
  for (const o of p.others || []) o.main = main.id
  main.others = [...(main.others || []), p, ...(p.others || [])]
  const known = new Set(main.shops.map((s) => lower(s.seller)))
  // A deal in the same shop is not another place to buy.
  if (fromShop(p) !== fromShop(main)) main.shops = [...main.shops, ...p.shops.filter((s) => !known.has(lower(s.seller)))]
}
