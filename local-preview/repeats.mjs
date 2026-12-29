// Supplements that are listed twice: a maker's own listing and another shop's listing of the same product,
// or one shop's extra listings of it for partners, subscribers and box deals. Each becomes one card.
import { splitSize } from "./sizes.mjs"

const lower = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’®™©]/g, "")
const words = (s) => lower(s).match(/[a-z0-9]+(?:\.\d+)?/g) || []
// "MRO MaryRuth, LLC" and "MaryRuth Organics" are one maker.
const maker = (brand) => words(lower(brand).replace(/^mro /, "").replace(/\(.*/, "")).filter((w) => !/^(llc|inc|pbc|co|company|corp|the|organics?|nutrition|supplements?|labs?|health|naturals?|foods?|products|vitamins?)$/.test(w)).join("")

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
const barcodes = (p) => [p.details.barcode ?? []].flat().map((b) => String(b?.barcode ?? b).replace(/\D/g, "").replace(/^0+/, "")).filter((b) => b.length >= 10).sort().join()
const deal = (p) => words(lower(p.name).replace(DEAL, " ")).join(" ")
const isDeal = (p) => (lower(p.name).match(DEAL) || []).length

// Takes the listed products and returns them without the repeats. Each repeat gains "main", and its shops go to the one that stays.
export function mergeRepeats(products) {
  const groups = new Map()
  const put = (key, p) => groups.set(key, [...(groups.get(key) || []), p])
  for (const p of products) {
    if (p.category !== "Vitamins and wellness" || !p.brand) continue
    const brand = maker(p.brand)
    const head = p.from === "Sustaimarket" ? p.name.split(/ - | \| | – /)[0] : p.name
    const key = wordKey(head, p.brand)
    if (brand && key) put(`name|${brand}|${key}`, p)
    if (barcodes(p)) put(`code|${brand}|${barcodes(p)}|${deal(p)}`, p)
  }
  for (const [key, all] of groups) {
    const kept = all.filter((p) => !p.main).sort((a, b) => (a.from === "Sustaimarket") - (b.from === "Sustaimarket") || isDeal(a) - isDeal(b))
    const [main, ...rest] = kept
    for (const p of rest) {
      // Two listings with one name in the same shop can be two products, so only their barcodes join them.
      if (key.startsWith("name|") && (p.from === main.from || !sameThing(main, p))) continue
      p.main = main.id
      main.others = [...(main.others || []), p, ...(p.others || [])]
      const known = new Set(main.shops.map((s) => lower(s.seller)))
      // A deal in the same shop is not another place to buy.
      if (p.from !== main.from) main.shops = [...main.shops, ...p.shops.filter((s) => !known.has(lower(s.seller)))]
    }
  }
  return products.filter((p) => !p.main)
}
