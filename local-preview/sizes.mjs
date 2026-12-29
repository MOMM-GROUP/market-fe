// One item sold in several sizes is often listed once per size. These put such listings together:
// one product in the list, with a size choice on its page.
const NUM = "\\d[\\d,]*(?:\\.\\d+)?(?:/\\d+)?"
const UNIT =
  "fl\\.? ?oz|fluid ounces?|oz|ounces?|ml|l|liters?|litres?|gal|gallons?|pints?|quarts?|g|grams?|kg|lbs?|pounds?|in|inch(?:es)?|cm|mm|ft|feet|yards?|" +
  "count|ct|packs?|pk|pcs?|pieces?|servings?|loads?|sheets|rolls?|pairs?|bags|bars|pods|tablets|capsules|softgels|gummies|wipes|refills?|wicks?"
const PATTERNS = [
  // Trailing words that turn an amount into something else, such as 10g protein, are not sizes.
  new RegExp(`\\(?${NUM}(?: ?(?:"|”|''|x|×|-|by) ?${NUM})*(?: ?-? ?(?:${UNIT})\\b\\.?| ?(?:"|”|''))(?! ?(?:of )?(?:protein|omega|collagen|fiber|sugar|carb|caffeine|cbd|thc|per))\\)?`, "gi"),
  new RegExp(`\\(?(?:pack|set|box|case) of ${NUM}\\)?`, "gi"),
  new RegExp(`${NUM} ?(?:/|per) ?case`, "gi"),
  /\b(?:travel|full|mini|jumbo|family|value|trial|sample)[- ]size\b/gi,
]
const WORDS = /\b(?:(?:extra|x)[- ]?)?(?:small|large)\b(?! (?:batch|breed|dog|cat|pore|animal))|\bmedium\b(?! (?:roast|hold|coverage|firm|weight|skin|shade|brown|blonde?|breed))/gi
const BEDS = /\b(?:twin(?: xl)?|queen|(?:cal(?:ifornia)? |split )?king)(?: size)?\b/gi

export function splitSize(name, category = "") {
  const found = []
  let rest = name.replace(/[“”]/g, '"').replace(/’/g, "'")
  const patterns = [...PATTERNS, ...(category === "Makeup" ? [] : [WORDS]), ...(/^(Home and garden|Furniture)$/.test(category) ? [BEDS] : [])]
  for (const re of patterns)
    rest = rest.replace(re, (m, ...args) => {
      found.push([args.find((a) => typeof a === "number"), m.replace(/^\(|\)$/g, "").replace(/[\s,]+$/, "").trim()])
      return " "
    })
  return {
    base: rest.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
    size: found.map(([, m]) => m).join(", "),
  }
}

// "16 fl. oz", "16oz" and "16 ounces" are one size.
const plainSize = (size) =>
  size.toLowerCase().replace(/\bfl\.? ?|fluid /g, "").replace(/ounces?/g, "oz").replace(/pieces?|pcs?|counts?/g, "ct").replace(/(?:pack|set|case|box) of (\d+)/g, "$1 pack").replace(/packs|pk/g, "pack")
    .split(",").map((x) => x.replace(/[^a-z0-9.]+/g, "")).sort().join()

// Listings that differ in any of these are different items, even under one name.
const APART = ["gender_or_audience", "age_range", "color", "colors_available", "scent", "flavor", "phone_model", "metal", "animal"]
const same = (v) => JSON.stringify([v ?? []].flat().map((x) => (typeof x === "object" ? x : String(x).toLowerCase())).sort())
const itemKey = (p, base) =>
  JSON.stringify([p.from, (p.brand || "").toLowerCase(), p.soldBy, p.category, base, ...APART.map((k) => same(p.details[k]))])
const sizeKey = (p) => same([p.details.size, p.details.sizes_available, p.details.clothing_size, p.details.shoe_size, p.details.bed_size])
const amount = (size) => size.split(/[^\d.,/]+/).filter((x) => /\d/.test(x)).map((x) => parseFloat(x.replaceAll(",", "")))
const bySize = (a, b) => {
  const [x, y] = [amount(a.label), amount(b.label)]
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return (a.price ?? 0) - (b.price ?? 0)
}

// Takes products with the most complete first, and returns the ones to list. Each may gain "sizes", the choices to show,
// and the others gain "main", the listed product they belong to.
export function mergeSizes(products) {
  const items = new Map()
  for (const p of products) {
    const { base, size } = splitSize(p.name, p.category)
    // Without a brand, two makers could share a name.
    if (!base || !(p.brand || p.soldBy)) continue
    const key = itemKey(p, base)
    if (!items.has(key)) items.set(key, [])
    items.get(key).push({ p, size })
  }
  const join = (main, others) => {
    for (const { p } of others) p.main = main.p.id
    main.p.others = others.map(({ p }) => p)
  }
  for (const all of items.values()) {
    if (all.length < 2) continue
    // The same thing listed twice: same name, size and price.
    const once = new Map()
    for (const x of all) {
      const key = JSON.stringify([plainSize(x.size), x.p.price, x.p.currency, sizeKey(x.p)])
      if (!once.has(key)) once.set(key, [])
      once.get(key).push(x)
    }
    const kinds = [...once.values()]
    const labels = new Set(kinds.map(([x]) => plainSize(x.size)))
    if (labels.size < kinds.length || kinds.length === 1) {
      // Same name and size but something else differs, and we can't say what. Only exact repeats are joined.
      for (const [first, ...rest] of kinds) if (rest.length) join(first, rest)
      continue
    }
    const sizes = kinds.map(([x]) => ({ id: x.p.id, label: x.size || "Size not stated", price: x.p.price, currency: x.p.currency })).sort(bySize)
    const [main, ...others] = all
    join(main, others)
    for (const { p } of all) p.sizes = sizes
  }
  return products.filter((p) => !p.main)
}
