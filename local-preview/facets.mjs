// Details that only matter in some categories: sizes, scents, forms and so on.
// Collected fields come first. When a field is missing, the listing's name is read, which often states it.
// Which filter shows in which category is in public/rules.js.

import { kindFacets } from "./kinds.mjs"
import { healthGoals, pieces, servings } from "./supplements.mjs"

const list = (v) => (v == null || v === "" ? [] : [v].flat().map((x) => (typeof x === "object" ? x?.original : x)).filter((x) => x != null).map(String))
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
  ["Keto", /\bketo/], ["Kosher", /kosher/], ["Halal", /halal/],
  ["No added sugar", /no added sugar/],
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
const HOME = new Set(["Furniture", "Bedding and mattresses", "Rugs", "Lighting", "Home and garden", "Fragrance and candles"])
const SCENTED = new Set(["Bath and body", "Hair", "Face", "Sun care", "Shaving and beard", "Fragrance and candles", "Laundry and cleaning", "Pets", "Gifts and sets"])
const EATEN = new Set(["Vitamins and wellness", "Food and drink", "Mouth care"])

// In ounces, as pots are sold by the quart: 32 oz.
const HOLDS = [
  [16, "Up to 16 oz"], [32, "17 to 32 oz"], [96, "Over 1 to 3 quarts"], [192, "Over 3 to 6 quarts"], [Infinity, "Over 6 quarts"],
]
const SIZES = [[3.4, "Travel, up to 3.4 oz"], [12, "Regular, up to 12 oz"], [Infinity, "Large, over 12 oz"]]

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
  if (is("Bedding and mattresses", "Home and garden", "Baby and kids", "Furniture") && /sheet|duvet|blanket|mattress|comforter|quilt|bed/.test(n)) out.bed_size = pickAll(BEDS, n)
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
  if (oz && PERSONAL.has(category)) out.size_group = [range(oz, SIZES)]
  if (oz && is("Kitchen and dining") && /bottle|tumbler|mug|cup/.test(n)) out.capacity = [range(oz, HOLDS)]
  const loads = is("Laundry and cleaning") && number(/(\d+)\s*loads?\b/, n)
  if (loads) out.loads = [range(loads, [[32, "Up to 32"], [64, "33 to 64"], [Infinity, "65 or more"]])]
  return out
}

// Fields that hold one or more plain words. Each spelling that means the same thing is brought together in SAME.
const WORDS = `gender_or_audience garment_type fit length sleeve neckline rise pattern shoe_type shoe_width occasion room bed_size firmness finish
  indoor_outdoor shape seats skin_type hair_type skin_concern shade form dietary roast animal life_stage pet_size diaper_size metal
  wood_type weave wax_type wick fill mattress_type rug_construction bulb_base stone coating ring_size cup_size bristle power_source use key_nutrients phone_model`.split(/\s+/)
export const COLLECTED = [...WORDS, ..."clothing_size size_group shoe_size age_range pack_count waist inseam heel_height thread_count assembly capacity spf caffeine serving_count loads absorbency fluoride health_goal burn_time oven_max_temperature warranty weight_capacity part_materials scent_notes".split(" ")]
export const MEASURED = ["width", "depth", "height"]
const YES = { dishwasher_safe: "Dishwasher safe", microwave_safe: "Microwave safe", oven_safe: "Oven safe", leakproof: "Leakproof", insulated: "Insulated", induction: "Works on induction" }
export const COLLECTED_YES = Object.keys(YES)

const same = (o) => Object.fromEntries(Object.entries(o).flatMap(([to, from]) => from.split(", ").map((f) => [f, to])))
const SAME = {
  skin_type: same({ "All skin types": "all", Dry: "dehydrated" }),
  hair_type: same({
    "All hair types": "all", "Curly or coily": "curly, coily, wavy, kinky, textured", "Dry or damaged": "dry, damaged, brittle, bleached",
    "Fine or thin": "fine, thin, thinning", "Color-treated": "blonde", Oily: "greasy",
  }),
  animal: same({ Dogs: "dog", Cats: "cat", Horses: "horse", Birds: "bird" }),
  form: same({ Chews: "chewables" }),
  bristle: same({ "Extra soft": "ultra soft, super soft" }),
  pet_size: same({ Small: "s", Medium: "m", Large: "l" }),
  finish: same({ "Dewy or glowy": "dewy, luminous", Shimmer: "glitter" }),
  shape: same({ Rectangle: "rectangular, cross sewn rectangle, concentric rectangle, vertical stripe rectangle, runner" }),
  mattress_type: same({ "Memory foam": "foam" }),
  fill: same({ Down: "feather and down, feather", Cotton: "organic cotton", Latex: "natural latex", Foam: "memory foam", "Down alternative": "corn fiber, kapok" , Buckwheat: "buckwheat hulls" }),
  key_nutrients: same({ Probiotic: "probiotics", Prebiotic: "prebiotics", "Omega-3": "omega 3", "Vitamin D": "vitamin d, vitamin d3, vitamin d2", "Vitamin B complex": "b-complex", Turmeric: "curcumin" }),
}
// These are claims, and have their own filters.
const CLAIMED = /^(vegan|vegetarian|gluten-free|non-gmo|dairy-free|soy-free|nut-free|sugar-free)$/
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const nutrient = (s) => cap(s).replace(/\b(dha|epa|gaba|5-htp)\b/i, (x) => x.toUpperCase()).replace(/^Vitamin ([a-z]\d*)$/, (_, x) => "Vitamin " + x.toUpperCase()).replace(/^Coq/, "CoQ")
const diaper = (s) => (/^(nb|newborn)/i.test(s) ? "Newborn" : s.replace(/^(?:size )?(\d).*/i, "Size $1"))
const WRITE = { phone_model: (s) => phone(s), shoe_width: (s) => width(s), key_nutrients: nutrient, diaper_size: diaper }
// "Oak" finds white and red oak too.
const wood = (v) => list(v).flatMap((w) => (/ oak$/i.test(w) ? ["Oak", cap(w)] : [cap(w)]))
// Finishes come as paint codes and stain names: "100-Black", "M603-Marine Grade Brown", "Formaldehyde Free Natural".
const HOME_FINISHES = [
  ["Unfinished", /unfinished|untreated|raw brass|raw copper/], ["Oiled or waxed", /\boil(?!-| rubbed)(?:ed)?\b|\bwax/], ["Lacquered", /lacquer|urethane/],
  ["Painted", /\bpaint/], ["Powder coated", /powder[- ]?coat/], ["Black", /\bblack\b|\bebony\b/], ["White", /\bwhite\b(?! (?:oak|gold))/], ["Gray", /\bgr[ae]y\b|graphite|slate/],
  ["Brass or gold", /\bbrass|\bgold\b/], ["Bronze", /bronze/], ["Copper", /copper/], ["Nickel, steel or silver", /nickel|steel|galvanized|chrome|sterling|platinum|gunmetal|iron/],
  ["Dark wood", /espresso|asbury|walnut|\bdark (?:oak|stain)|dark-stained|coffee|chocolate|mahogany|chestnut/], ["Natural wood", /\bnatural\b(?! iron)|\b(?:oak|ash|maple|cherry|birch|teak)\b(?! - wood)/],
]
const homeFinish = (v) => [...new Set(list(v).filter((s) => !/fabric|leather/i.test(s)).flatMap((s) => pickAll(HOME_FINISHES, s.toLowerCase().replace(/please note.*/, ""))))]

// Bed sizes, which shops write in many ways: "Cal. King with Frost Cooling Cover", "TXL", "Full/Queen (96\"x96\")", "Eastern King".
const BED_SIZES = [
  ["Alaskan king", /\balaskan?[ -]king/], ["California king", /\b(?:cal(?:ifornia)?|ca)\.?[ -]?king|\bck\b/], ["Split king", /split (?:cal\w*\.? )?k(?:ing)?\b/], ["Twin XL", /\btwin[ -]?xl\b|\btxl\b|\b(?:xl|extra long)[ -]twin/],
  ["Crib", /\bcrib\b/], ["Toddler", /\btoddler\b/], ["Queen", /\bqueen\b|\bqn\b/], ["Full", /\bfull\b(?! size)|\bfull size\b|\bdouble\b/],
  ["King", /\bking\b/], ["Twin", /\btwin\b|\bsingle\b/],
]
export function bedSizes(values) {
  const found = new Set()
  for (const v of values) {
    let s = v.toLowerCase().replace(/with (?:king|standard) pillowcases?/, "").replace(/\ball (?:king|queen) sizes\b/, "")
    if (/pillow|sham\b/.test(s)) continue
    for (const [size, re] of BED_SIZES)
      // What one size matched is taken out, so "Cal king" isn't a king too, and "King / Cal king" is both.
      if (re.test(s)) found.add(size), (s = s.replace(new RegExp(re.source, "g"), " "))
  }
  return [...found]
}
// "Luxury firm" is what most mattress shops call medium firm. A split mattress has two.
const FIRMNESS = [["Extra firm", /extra firm/], ["Medium firm", /med(?:ium)?[ -/]*firm|luxury firm/], ["Firm", /\bfirm\b/], ["Medium", /\bmed(?:ium)?\b/], ["Soft", /soft|plush/]]
const firmness = (v) =>
  list(v).flatMap((s) => {
    const split = /split/i.test(s)
    let rest = s.toLowerCase().replace(split ? /\// : /$^/, " , ")
    return FIRMNESS.filter(([, re]) => re.test(rest) && ((rest = rest.replace(re, " ")), true)).map(([k]) => k)
  })

// A rug's sides in feet: "5'3\" x 7'6\"", "200x300 cm", "27\" x 9' Runner", "6 x 9'", "8' Round".
export function rugFeet(text) {
  const s = String(text).toLowerCase().replace(/[’′]/g, "'").replace(/[”″“]|''/g, '"')
  const sides = s.split(/\s*[x×]\s*/)
  const metric = /cm\b/.test(s) || /^\D*\d{3}\s*[x×]\s*\d{3}\D*$/.test(s)
  const side = (part, other) => {
    const [, feet, inch] = /(\d+(?:\.\d+)?)\s*(?:'|ft\b|feet\b)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|$|(?= )))?/.exec(part) || []
    if (feet) return Number(feet) + Number(inch || 0) / 12
    const n = Number(/(\d+(?:\.\d+)?)/.exec(part)?.[1])
    if (!n) return null
    if (metric) return n / 30.48
    if (/"|\bin\b|inch/.test(part)) return n / 12
    // "6 x 9'": the last side says which unit it is.
    return /'|ft\b|feet/.test(other || "") ? n : /"|\bin\b|inch/.test(other || "") ? n / 12 : null
  }
  const found = sides.slice(0, 2).map((part, i) => side(part, sides[1 - i])).filter((n) => n > 0.9 && n < 45)
  return sides.length > 2 || !found.length ? null : found.length === 2 || sides.length === 1 ? found.sort((a, b) => a - b) : null
}
const RUG_SIZES = [
  [8, "Smaller than 3 x 5 ft"], [19, "About 3 x 5 ft"], [31, "About 4 x 6 ft"], [46, "About 5 x 8 ft"], [66, "About 6 x 9 ft"], [92, "About 8 x 10 ft"], [118, "About 9 x 12 ft"], [Infinity, "10 x 14 ft or larger"],
]
export function rugSize(text) {
  const feet = rugFeet(text)
  if (!feet) return null
  const [a, b = a] = feet
  if (b / a >= 2.3 && b >= 5) return "Runner"
  if (b / a <= 1.05 && b >= 3) return range(b, [[4.6, "Round or square, up to 4 ft"], [6.9, "Round or square, 5 to 6 ft"], [8.9, "Round or square, 7 to 8 ft"], [Infinity, "Round or square, 9 ft or more"]])
  // One number alone is a round rug, unless it is a mat's length.
  return feet.length < 2 && !/round|square|octagon/i.test(text) && b < 3 ? null : range(a * b, RUG_SIZES)
}

// "66\"W x 19\"D x 49\"H", "Width: 33 in": the first of each, when the listing gives no separate width, depth and height.
function fromDimensions(text) {
  const out = {}
  const s = String(text).replace(/[”″]/g, '"')
  for (const [k, letter, word] of [["width", "W", "Width"], ["depth", "D", "Depth"], ["height", "H", "Height"]]) {
    const m = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*("|in\\.?|inches|cm)?\\s*${letter}\\b|(?:^|[^a-z] ?)(?:${letter}|(?:overall |total )?${word})\\s*:?\\s*(\\d+(?:\\.\\d+)?)\\s*("|in\\b|inches|cm)`, "i").exec(s)
    const n = m && Number(m[1] || m[3])
    const cm = m && (m[2] || m[4] || (/\bcm\b/.test(s) && !/"|\bin\b|inch/.test(s) ? "cm" : "")) === "cm"
    if (n) out[k] = Math.round((cm ? n / 2.54 : n) * 100) / 100
  }
  return out
}

const phone = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bIphone/g, "iPhone").replace(/(\d)E\b/g, "$1e")
function words(field, value) {
  return list(value)
    .map((v) => v.replace(/^\d+\.\s*/, "").trim())
    .filter((v) => v && v.length < 40 && !(field === "dietary" && CLAIMED.test(v.toLowerCase())))
    .map((v) => SAME[field]?.[v.toLowerCase()] || (WRITE[field] || cap)(v))
}

// Clothing and children's sizes, which shops write in many ways: "6-12m", "6-12 mo." and "6-12 Months".
const LONG = { small: "S", medium: "M", large: "L", "x-large": "XL", "extra large": "XL", "x-small": "XS", xxl: "2XL", xxxl: "3XL", nb: "Newborn", newborn: "Newborn" }
export function wearSize(v) {
  const s = String(v).trim().toLowerCase()
  if (LONG[s]) return LONG[s]
  if (LETTERS.test(s)) return letterSizes([s])[0]
  const age = /^(\d+)(?:\s*(?:-|to)\s*(\d+))?\s*(m|mos?\.?|months?|y|yrs?|years?)$/.exec(s)
  if (age) return `${age[1]}${age[2] ? "-" + age[2] : ""} ${age[3][0] === "m" ? "months" : age[2] || age[1] !== "1" ? "years" : "year"}`
  if (/^\d{1,2}t$/.test(s)) return s.toUpperCase()
  return /^\d{1,2}(\.5)?$/.test(s) ? s.replace(/^0(?=\d)/, "") : null
}
// Shoe sizes, which differ for women and men: "US 8.5 | EU 40", "m9 / w10.5", "9D", "Mens 9-9.5 | Womens 10-10.5".
const WHOSE = { m: "Men’s", w: "Women’s" }
export function shoeSizes(v, whose = "", currency = "USD") {
  const s = String(v).trim()
  const both = [...s.matchAll(/\b(m|w)(?:en'?s|omen'?s)?\s*(\d+(?:\.5)?)(?:-(\d+(?:\.5)?))?/gi)]
  if (both.length) return both.flatMap(([, who, from, to]) => [from, to].filter(Boolean).map((n) => `${WHOSE[who.toLowerCase()]} US ${n}`))
  const us = /\bUS\s*(\d+(?:\.5)?)/i.exec(s)?.[1]
  const n = us || /^(\d{1,2}(?:\.5)?)\s*[A-E]{0,3}$/.exec(s)?.[1]
  if (!n) return [wearSize(s)]
  if (!us && n >= 34) return [`EU ${n}`]
  if (!us && currency !== "USD") return [currency === "GBP" ? `UK ${n}` : n]
  return [`${whose ? whose + " " : ""}US ${n}`]
}
// Laces, insoles, cleaners and the like are sold with shoes, but have no shoe size or kind of shoe.
// "Heel Strap Sandal" is a sandal, though some lists take it for a strap.
const EXTRAS = /^(insoles and parts|shoe care)$/i
const EXTRA_NAME = /\b(?:shoe ?laces?|insoles?|innersoles?|(?<!leather )footbeds?|shoe trees?|kit)\b(?! (?:shoe|boot|sandal))|\b(?:laces|(?<!monk )straps|half soles?)(?: - .*)?$/i
const shoeTypes = (p) => list(p.details.shoe_type).map((t) => (EXTRAS.test(t) && /\bsandals?(?: - .*)?$/i.test(p.name) ? "sandals" : t === "slides" ? "sandals" : t))
// Without a stated kind, a name that ends in one says it: "Men's Canoe Sole Cowhide Moccasins".
const NAMED = [
  ["boat shoes", "boat shoe"], ["sandals", "sandal|slide|huarache"], ["loafers", "loafer"], ["sneakers", "sneaker"], ["oxfords", "oxford"], ["moccasins", "moccasin"],
  ["clogs and mules", "clog|mule"], ["slippers", "slipper"], ["heels", "pump|heel"], ["flats", "flat"], ["boots", "boot"],
].map(([kind, words]) => [kind, new RegExp(`\\b(?:${words})s?(?=$| - | ?[:|(,])`, "i")])
export const isShoe = (p) => {
  const types = shoeTypes(p)
  return types.length ? !types.every((t) => EXTRAS.test(t)) : !EXTRA_NAME.test(p.name)
}
// Men's shoes in D are medium and in EE wide. Women's run one step narrower.
const WIDTHS = { m: "Medium", w: "Wide", d: "D (men’s medium)", e: "E (men’s wide)", ee: "EE (men’s wide)", eee: "EEE (men’s extra wide)" }
function width(s) {
  if (/^d \(wide\)$/i.test(s)) return "D (women’s wide)"
  const letters = /^(?:([a-f]{1,3}|m|w)(?: \(.*\))?|.*\(([a-f]{1,3})\))$/i.exec(s)
  const found = (letters?.[1] || letters?.[2])?.toLowerCase()
  return found ? WIDTHS[found] || found.toUpperCase() : cap(s)
}
const age = (v) => {
  const from = /^(?:ages? )?(\d+)\s*(?:\+|and up)$/i.exec(v.trim())
  return from ? `${from[1]} and up` : wearSize(v)
}
const good = (values) => values.filter(Boolean)
const within = (values, steps) => good(values.map(Number)).map((n) => range(n, steps))
const inner = (v, key) => [v ?? []].flat().map((x) => x?.[key])
const firstNumber = (v) => list(v).map((x) => /\d+/.exec(x)?.[0])

// How long the maker stands behind it: "lifetime guarantee", "25 year warranty".
const promise = (v) => {
  if (/life/i.test(v)) return "Lifetime"
  const years = /(\d+)[ -]?(?:years?|yrs?)\b/i.exec(v)?.[1]
  return years ? (years < 10 ? "Under 10 years" : "10 years or more") : null
}

// Fields that hold numbers or amounts, sorted into a few ranges.
const SPF = [[29, "SPF 15 to 29"], [49, "SPF 30 to 49"], [Infinity, "SPF 50 and up"]]
const AMOUNTS = {
  spf: (v) => within(inner(v, "spf"), SPF),
  capacity: (v) => within(inner(v, "fl_oz"), HOLDS),
  pack_count: (v) => within(firstNumber(v).filter((n) => n > 1), [[3, "2 to 3"], [9, "4 to 9"], [Infinity, "10 or more"]]),
  loads: (v) => within(firstNumber(v), [[32, "Up to 32"], [64, "33 to 64"], [Infinity, "65 or more"]]),
  thread_count: (v) => within(firstNumber(v), [[399, "Under 400"], [799, "400 to 799"], [Infinity, "800 and up"]]),
  burn_time: (v) => within(inner(v, "hours_max"), [[30, "Up to 30 hours"], [50, "31 to 50 hours"], [Infinity, "Over 50 hours"]]),
  oven_max_temperature: (v) => within(firstNumber(v), [[499, "Up to 499°F"], [599, "500 to 599°F"], [Infinity, "600°F and up"]]),
  warranty: (v) => good(list(v).map(promise)),
  heel_height: (v) => within(inner(v, "inches"), [[1, "Up to 1 inch"], [2, "1 to 2 inches"], [Infinity, "Over 2 inches"]]),
  weight_capacity: (v) => within(inner(v, "pounds"), [[200, "Up to 200 lbs"], [299, "201 to 299 lbs"], [Infinity, "300 lbs or more"]]),
  inseam: (v) => good(inner(v, "inches")).map((n) => `${n} inches`),
  waist: (v) => good(inner(v, "inches")).map((n) => `${n} inches`),
  fluoride: (v) => list(v).map((x) => (/^no$/i.test(x) ? "No fluoride" : "With fluoride")),
  assembly: (v) => list(v).map((x) => (x === "required" ? "Needs assembly" : cap(x))),
  caffeine: (v) => list(v).map((x) => (/caffeine-free/i.test(x) ? "Caffeine-free" : /decaf/i.test(x) ? "Decaf" : "Contains caffeine")),
  absorbency: (v) => list(v).flatMap((x) => pickAll(ABSORB, x.toLowerCase())),
  age_range: (v) => good(list(v).map(age)),
}

const WORN = new Set(["Clothing", "Baby and kids", "Period and intimate care", "Pets"])

export function facets(p) {
  const d = p.details
  const out = fromName(p.name, p.category)
  const put = (k, values) => values.length && (out[k] = values)
  for (const k of WORDS) put(k, words(k, k === "length" && !Array.isArray(d[k]) ? null : d[k]))
  for (const k in AMOUNTS) if (d[k] != null) put(k, AMOUNTS[k](d[k]))
  for (const [field, rules] of [["scent", SCENTS], ["flavor", FLAVORS]])
    put(field, pickAll(rules, list(d[field]).join(" ; ").toLowerCase()))
  // Sizes in stock when we know them, otherwise every size it comes in.
  const sizes = (read, ...fields) => fields.map((f) => good(list(d[f]).map(read))).find((s) => s.length) || []
  for (const k of ["shoe_type", "shoe_width"]) if (p.category !== "Shoes" || !isShoe(p)) delete out[k]
  if (p.category === "Shoes" && !isShoe(p)) delete out.heel_height
  else if (p.category === "Shoes") {
    const who = `${list(d.gender_or_audience)} ${p.name}`.toLowerCase()
    const [women, men] = [/\bwomen/.test(who), /\bmen/.test(who)]
    // The shop's own size chart, such as "US men's", says more than who the shoe is for.
    const scale = list(d.shoe_size_scale)[0] || ""
    const whose = /women/i.test(scale) ? WHOSE.w : /\bmen/i.test(scale) ? WHOSE.m : scale || women === men ? "" : women ? WHOSE.w : WHOSE.m
    const read = (v) => shoeSizes(v, whose, /^US\b/.test(scale) ? "USD" : p.currency)
    const types = shoeTypes(p).filter((t) => !EXTRAS.test(t))
    put("shoe_type", words("shoe_type", types.length ? types : NAMED.find(([, re]) => re.test(p.name))?.[0]))
    put("shoe_size", ["sizes_available", "shoe_size"].map((f) => good(list(d[f]).flatMap(read))).find((s) => s.length) || [])
    // "9D" gives the width too.
    if (!out.shoe_width) put("shoe_width", good(list(d.sizes_available ?? d.shoe_size).map((v) => /^\d+(?:\.5)?\s*([A-E]{1,3})$/.exec(v)?.[1])).map(width))
  } else if (WORN.has(p.category)) put("clothing_size", sizes(wearSize, "sizes_available", "clothing_size", "size_group", "size"))
  if (p.category === "Vitamins and wellness") {
    put("health_goal", healthGoals(p.name, p.type, d.health_goal))
    const doses = servings(p.name, d)
    if (doses) out.serving_count = [range(doses, [[20, "Up to 20"], [30, "21 to 30"], [60, "31 to 60"], [100, "61 to 100"], [Infinity, "Over 100"]])]
    const count = pieces(p.name, d)
    if (count) out.piece_count = [range(count, [[30, "Up to 30"], [60, "31 to 60"], [120, "61 to 120"], [Infinity, "Over 120"]])]
    // The label often names the form only in "Serving size: 2 capsules" or "90 Count, gummies".
    if (!out.form?.length) put("form", pickAll(FORMS, [d.serving_size, d.size, d.unit_count].flatMap(list).join(" ; ").toLowerCase()).filter((f) => /^(?:Gummies|Capsules|Softgels|Tablets|Chews)$/.test(f)).slice(0, 1))
    if (!out.caffeine && /caffeine[- ]free|decaf/i.test(p.name)) out.caffeine = ["Caffeine-free"]
  }
  if (HOME.has(p.category)) {
    const sized = ["sizes_available", "size", "bed_size"].map((f) => list(d[f]))
    delete out.finish
    put("finish", homeFinish(d.finish))
    delete out.wood_type
    put("wood_type", wood(d.wood_type))
    delete out.firmness
    put("firmness", firmness(d.firmness))
    // A pillow or its case comes in king too, but fits no bed.
    if (/pillow|\bsham|bolster/i.test(p.name) && !/sheet|duvet|quilt|comforter|bundle/i.test(p.name)) delete out.bed_size
    else if (p.category === "Bedding and mattresses" || d.bed_size) {
      const found = sized.map(bedSizes).find((s) => s.length)
      if (found) out.bed_size = found
      else if (out.bed_size) out.bed_size = bedSizes(out.bed_size)
    }
    if (p.category === "Rugs") {
      const sizes = [...sized.slice(0, 2), list(d.dimensions)].map((v) => good(v.map(rugSize))).find((s) => s.length)
      if (sizes) put("rug_size", sizes)
      // Every size of a rug can have its own shape.
      const shapes = [["Round", /round/], ["Oval", /oval/], ["Square", /square/], ["Octagon", /octagon/], ["Rectangle", /rect/]]
      put("shape", [...new Set([...(out.shape || []).filter((s) => shapes.some(([k]) => k === s)), ...sized.slice(0, 2).flat().flatMap((s) => pickAll(shapes, s.toLowerCase()))])])
    }
    if (!out.scent) put("scent", pickAll(SCENTS, list(d.scent_notes).join(" ; ").toLowerCase()))
    if (p.category === "Furniture" || p.category === "Lighting") {
      const found = fromDimensions(d.dimensions || "")
      for (const k of MEASURED) if (!inches(d[k]) && found[k]) out[k] = found[k]
    }
  }
  if (PERSONAL.has(p.category)) put("size_group", within(inner(d.volume, "fl_oz"), SIZES))
  const yes = Object.keys(YES).filter((k) => /^(true|yes)$/i.test(String(d[k]))).map((k) => YES[k])
  const no = Object.keys(YES).filter((k) => /^no$/i.test(String(d[k]))).map((k) => YES[k])
  put("features", [...(out.features || []).filter((f) => !no.includes(f)), ...yes])
  for (const k of MEASURED) if (inches(d[k])) out[k] = inches(d[k])
  if (p.category === "Bags and wallets") {
    const found = fromDimensions(list(d.dimensions).join(" ; "))
    for (const k of MEASURED) if (!out[k] && found[k]) out[k] = found[k]
  }
  kindFacets(p, out)
  for (const k in out) if (Array.isArray(out[k])) out[k] = [...new Set(out[k])]
  return Object.fromEntries(Object.entries(out).filter(([, v]) => typeof v === "number" || v.length))
}
