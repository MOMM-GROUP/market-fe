// Details that only matter in some categories: sizes, scents, forms and so on.
// Collected fields come first. When a field is missing, the listing's name is read, which often states it.
// Which filter shows in which category is in public/rules.js.

const list = (v) => (v == null || v === "" ? [] : [v].flat().map((x) => (typeof x === "object" ? x.original : x)).filter((x) => x != null).map(String))
const pickAll = (rules, text) => rules.filter(([, re]) => re.test(text)).map(([label]) => label)
const range = (n, steps) => steps.find(([max]) => n <= max)[1]

const SCENTS = [
  ["Unscented", /unscented|(fragrance|scent|perfume)[- ]free|free (\+|&|and) clear/],
  ["Lavender", /lavender/], ["Citrus", /citrus|lemon|\borange\b|grapefruit|bergamot|\blime\b|tangerine|mandarin/],
  ["Mint and eucalyptus", /\bmint|peppermint|spearmint|eucalyptus|tea tree|rosemary/], ["Vanilla", /vanilla/],
  ["Floral", /\brose\b|floral|jasmine|geranium|ylang|gardenia|lilac|peony|neroli|hibiscus/],
  ["Coconut and tropical", /coconut|mango|tropical|pineapple/], ["Woody", /sandalwood|cedar|\bpine\b|santal|patchouli|vetiver|cypress/],
  ["Fruit and berry", /berry|cherry|peach|\bapple\b|pomegranate|\bmelon/],
]
const FLAVORS = [
  ["Unflavored", /unflavou?red/], ["Mint", /mint/], ["Berry", /berry|cherry|grape\b/], ["Citrus", /lemon|\blime\b|orange|citrus/],
  ["Vanilla", /vanilla/], ["Chocolate", /chocolate|cocoa/], ["Tropical", /tropical|mango|pineapple|coconut/], ["Cinnamon", /cinnamon/],
]
const FORMS = [
  ["Gummies", /gumm(y|ies)/], ["Capsules", /capsules?|\bcaps\b/], ["Softgels", /softgels?/], ["Tablets", /tablets?|caplets?/],
  ["Chews", /chews?\b/], ["Patches", /patch(es)?\b/], ["Pods", /\bpods?\b|\bpacs?\b/], ["Sheets", /(laundry|detergent|dryer|cleaning).*sheets?\b/],
  ["Bar", /\bbars?\b/], ["Stick", /\bstick\b/], ["Spray", /spray|\bmist\b/], ["Powder", /powder/], ["Wipes", /wipes?\b/],
  ["Liquid", /liquid|\bdrops\b|tincture|syrup|\bfl\.? ?oz/],
]
const SKIN = [
  ["Sensitive", /sensitive/], ["Dry", /\bdry\b(?! shampoo| brush)/], ["Oily", /oily|oil control/], ["Acne-prone", /acne|blemish|breakout/],
  ["Mature", /mature|anti-?aging|wrinkle|fine lines/], ["Combination", /combination/], ["All skin types", /all skin/],
]
const HAIR = [
  ["Curly or coily", /curl|coil|\bwav[ey]/], ["Dry or damaged", /\bdry\b(?! shampoo)|damaged|repair/], ["Fine or thin", /\bfine\b|thinning|thin hair|volumiz/],
  ["Color-treated", /colou?r[- ](treated|safe|protect)|blonde/], ["Oily", /oily|greasy/], ["Frizzy", /frizz/], ["All hair types", /all hair/],
]
const DIET = [
  ["Sugar-free", /sugar[- ]free|no sugar|zero sugar/], ["Keto", /\bketo/], ["Kosher", /kosher/], ["Halal", /halal/],
  ["Dairy-free", /dairy[- ]free/], ["Soy-free", /soy[- ]free/], ["Nut-free", /nut[- ]free/], ["Caffeine-free", /caffeine[- ]free|decaf/],
]
const BEDS = [["Crib", /\bcrib\b/], ["Twin", /\btwin\b/], ["Full", /\bfull\b(?! (coverage|size))/], ["Queen", /\bqueen\b/], ["King", /\bking\b/]]
const FEATURES = [
  ["Dishwasher safe", /dishwasher[- ]safe/], ["Leakproof", /leak[- ]?(proof|free)/], ["Insulated", /insulated/],
  ["Microwave safe", /microwave[- ]safe|microwavable/], ["Oven safe", /oven[- ]safe/],
]
const ANIMALS = [["Dogs", /\b(dog|dogs|puppy|puppies|canine)\b/], ["Cats", /\b(cat|cats|kitten|kittens|feline)\b/], ["Horses", /\b(horse|horses|equine)\b/]]
const ABSORB = [["Light", /\blight\b/], ["Regular", /\bregular\b/], ["Super", /\bsuper\b/], ["Heavy or overnight", /overnight|heavy|maximum|\bmaxi?\b/]]
const FINISH = [["Matte", /matte/], ["Dewy or glowy", /dewy|glow|luminous|radian/], ["Shimmer", /shimmer|glitter|metallic|sparkl/], ["Satin", /satin/]]
const AGES = [["Newborn", /newborn/], ["Baby", /infant|\bbab(y|ies)\b/], ["Toddler", /toddler|potty|training (pants|underwear)/], ["Kids", /\bkids?\b|child/]]

const LETTERS = /^(XXS|XS|S|M|L|XL|XXL|[2-6]XL|One size)$/i
const letterSizes = (values) =>
  [...new Set(values.flatMap((v) => v.split(/[/,;]/)).map((v) => v.trim()).filter((v) => LETTERS.test(v)))]
    .map((v) => (/one size/i.test(v) ? "One size" : v.toUpperCase().replace("XXL", "2XL")))

// The last amount in a name is the pack's: "Rose Bar with 2 oz Travel Tin - 12 oz".
function ounces(text) {
  const all = [...text.matchAll(/(\d+(?:\.\d+)?)\s*-?\s*(fl\.?\s*oz|oz|ounces?|ml|gallons?|liters?)\b/g)].at(-1)
  if (!all) return null
  const n = Number(all[1])
  return /^ml/.test(all[2]) ? n / 29.57 : /^gal/.test(all[2]) ? n * 128 : /^lit/.test(all[2]) ? n * 33.8 : n
}
const number = (re, text) => Number(re.exec(text)?.slice(1).find(Boolean)) || null
const inches = (v) => (v && typeof v === "object" && Number(v.inches) > 0 ? Number(v.inches) : null)

const PERSONAL = new Set(["Bath and body", "Hair", "Face", "Sun care", "Shaving and beard", "Mouth care"])
const SCENTED = new Set(["Bath and body", "Hair", "Face", "Sun care", "Shaving and beard", "Fragrance and candles", "Laundry and cleaning", "Pets", "Gifts and sets"])
const EATEN = new Set(["Vitamins and wellness", "Food and drink", "Mouth care"])

// What a listing's name tells us, for the category it is in.
function fromName(name, category) {
  const n = name.toLowerCase()
  const is = (...c) => c.includes(category)
  const out = {}
  const pack = number(/(\d+)[ -]?pack\b|(?:pack|set) of (\d+)/, n)
  if (pack > 1) out.pack_count = [range(pack, [[3, "2 to 3"], [9, "4 to 9"], [Infinity, "10 or more"]])]
  if (SCENTED.has(category)) out.scent = pickAll(SCENTS, n)
  if (EATEN.has(category)) out.flavor = pickAll(FLAVORS, n)
  if (is("Vitamins and wellness", "Laundry and cleaning", "Bath and body", "Mouth care", "Sun care", "Hair")) out.form = pickAll(FORMS, n)
  if (is("Face", "Bath and body", "Sun care", "Makeup", "Shaving and beard")) out.skin_type = pickAll(SKIN, n)
  if (is("Hair")) out.hair_type = pickAll(HAIR, n)
  if (is("Vitamins and wellness", "Food and drink")) out.dietary = pickAll(DIET, n)
  if (is("Home and garden", "Baby and kids") && /sheet|duvet|pillow|blanket|mattress|comforter|quilt|bed/.test(n)) out.bed_size = pickAll(BEDS, n)
  if (is("Kitchen and dining")) out.features = pickAll(FEATURES, n)
  if (is("Pets")) out.animal = pickAll(ANIMALS, n)
  if (is("Period and intimate care") && /tampon|pads?\b|liner|underwear|brief|napkin/.test(n)) out.absorbency = pickAll(ABSORB, n)
  if (is("Makeup")) out.finish = pickAll(FINISH, n)
  if (is("Baby and kids")) {
    out.age_range = pickAll(AGES, n)
    const size = /diaper/.test(n) && /\bsize (\d)\b/.exec(n)?.[1]
    if (size) out.diaper_size = [`Size ${size}`]
  }
  if (is("Mouth care")) {
    out.bristle = /brush/.test(n) ? pickAll([["Soft", /soft/], ["Medium", /medium/], ["Firm", /firm|hard bristle/]], n) : []
    out.fluoride = /fluoride[- ]free|(no|without) fluoride/.test(n) ? ["No fluoride"] : /fluoride/.test(n) ? ["With fluoride"] : []
  }
  if (is("Sun care", "Makeup", "Face")) {
    const spf = number(/spf\s?-?(\d+)/, n)
    if (spf) out.spf = [range(spf, [[29, "SPF 15 to 29"], [49, "SPF 30 to 49"], [Infinity, "SPF 50 and up"]])]
  }
  const oz = ounces(n)
  if (oz && PERSONAL.has(category)) out.size_group = [range(oz, [[3.4, "Travel, up to 3.4 oz"], [12, "Regular, up to 12 oz"], [Infinity, "Large, over 12 oz"]])]
  if (oz && is("Kitchen and dining") && /bottle|tumbler|mug|cup/.test(n)) out.capacity = [range(oz, [[16, "Up to 16 oz"], [32, "17 to 32 oz"], [Infinity, "Over 32 oz"]])]
  const count = is("Vitamins and wellness") && number(/(\d+)\s*(?:count|ct|capsules|softgels|tablets|gummies|caplets|caps|chews)\b/, n)
  if (count) out.serving_count = [range(count, [[30, "Up to 30"], [60, "31 to 60"], [120, "61 to 120"], [Infinity, "Over 120"]])]
  const loads = is("Laundry and cleaning") && number(/(\d+)\s*loads?\b/, n)
  if (loads) out.loads = [range(loads, [[32, "Up to 32"], [64, "33 to 64"], [Infinity, "65 or more"]])]
  return out
}

// Collected as written. They show as they come, so nothing here guesses.
export const COLLECTED = `clothing_size size_group pack_count gender_or_audience age_range garment_type fit length sleeve neckline rise
  pattern shoe_size shoe_width waist inseam occasion heel_height room bed_size firmness thread_count finish assembly indoor_outdoor
  shape seats capacity skin_type hair_type skin_concern shade spf form dietary roast caffeine serving_count loads animal life_stage
  pet_size diaper_size metal stone ring_size absorbency cup_size bristle fluoride burn_time power_source`.split(/\s+/)
export const MEASURED = ["width", "depth", "height"]
const YES = { dishwasher_safe: "Dishwasher safe", microwave_safe: "Microwave safe", oven_safe: "Oven safe", leakproof: "Leakproof", insulated: "Insulated" }
export const COLLECTED_YES = Object.keys(YES)

export function facets(p) {
  const d = p.details
  const out = fromName(p.name, p.category)
  for (const k of COLLECTED) if (list(d[k]).length) out[k] = list(d[k])
  for (const [field, rules] of [["scent", SCENTS], ["flavor", FLAVORS]]) {
    const found = pickAll(rules, list(d[field]).join(" ; ").toLowerCase())
    if (found.length) out[field] = found
  }
  const sizes = letterSizes(list(d.clothing_size).length ? list(d.clothing_size) : list(d.size))
  if (sizes.length) out.clothing_size = sizes
  const yes = Object.keys(YES).filter((k) => /^(true|yes)$/i.test(String(d[k]))).map((k) => YES[k])
  if (yes.length) out.features = [...new Set([...(out.features || []), ...yes])]
  for (const k of MEASURED) if (inches(d[k])) out[k] = inches(d[k])
  for (const k in out) if (Array.isArray(out[k])) out[k] = [...new Set(out[k])]
  return Object.fromEntries(Object.entries(out).filter(([, v]) => typeof v === "number" || v.length))
}
