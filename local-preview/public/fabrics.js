// Secondhand filters, shared by the server, the page and the tests.
// Each fabric with the other names sellers use for it.
export const FABRICS = {
  Cotton: ["cotton"],
  Linen: ["linen", "flax"],
  Hemp: ["hemp"],
  Bamboo: ["bamboo"],
  Wool: ["wool", "merino", "alpaca", "mohair", "angora"],
  Cashmere: ["cashmere"],
  Silk: ["silk"],
  Leather: ["leather", "suede"],
  Fur: ["fur", "shearling"],
  Down: ["goose down", "duck down", "down filled", "down fill"],
  "Lyocell or modal": ["lyocell", "tencel", "modal"],
  "Rayon or viscose": ["rayon", "viscose"],
  Polyester: ["polyester", "microfiber", "poly"],
  Nylon: ["nylon", "polyamide"],
  Acrylic: ["acrylic", "modacrylic"],
  Spandex: ["spandex", "elastane", "lycra"],
  "Faux leather or fur": ["polyurethane", "pleather", "leatherette"],
}
const word = (w) => new RegExp(`(?<![\\p{L}\\p{N}])${w.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s-]+")}(?![\\p{L}\\p{N}])`, "iu")
const NAMES = Object.entries(FABRICS).map(([name, words]) => [name, words.map(word)])
const FAUX = /(?:faux|vegan|imitation|fake|pu)[\s-]+(?:leather|suede|fur|shearling)/gi
const FREE = /\b(?:no|without|free (?:of|from))\s+[\p{L}]+|\b[\p{L}]+[\s-]free\b/giu

export function fabricsIn(text) {
  const said = String(text || "").replace(FREE, " ")
  const real = said.replace(FAUX, " ")
  return NAMES.filter(([name, res]) => res.some((re) => re.test(real)) || (name === "Faux leather or fur" && real !== said)).map(([name]) => name)
}
const same = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’.]/g, "").toLowerCase().trim()

// Why a listing is left out, or null when it stays.
export function dropped(item, f) {
  const named = [item.brand, item.title].map(same)
  const brand = f.noBrands.find((b) => word(same(b)).test(named[0]) || word(same(b)).test(named[1]))
  if (brand) return "brand"
  if (item.fabrics.some((x) => f.noFabrics.includes(x))) return "fabric"
  // A title that says "cotton" doesn't rule out a blend, so "only" needs a real fabric list.
  if (f.onlyFabrics.length && !(item.fabricListed && item.fabrics.length && item.fabrics.every((x) => f.onlyFabrics.includes(x))))
    return item.fabricListed && item.fabrics.length ? "fabric" : "unknown"
  if (f.needFabric && !item.fabrics.length) return "unknown"
  if (f.sites.length && !f.sites.includes(item.site)) return "other"
  if (f.max && !(item.price <= f.max)) return "other"
  if (f.size && !String(item.size || "").toLowerCase().split(/[\s,/|]+/).includes(f.size.toLowerCase().trim())) return "other"
  return null
}
