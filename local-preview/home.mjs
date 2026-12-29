// What a home product is, read from its name first and the shop's own label second: "Table lamps", "Sheets", "Dining tables".
// It gives the "Kind of product" filter for the home categories, and puts rugs, lamps, bedding and candles in their own.

const [FURNITURE, BEDDING, RUGS, LIGHTING, HOME, KITCHEN, CANDLES] = [
  "Furniture", "Bedding and mattresses", "Rugs", "Lighting", "Home and garden", "Kitchen and dining", "Fragrance and candles",
]
// Checked in order. Each word may be plural. The words have to end the name, or be in the shop's label.
const KINDS = [
  ["Pets", "Pet beds", "(?:pet|dog|cat) bed"],
  [CANDLES, "Candle care", "(?:candle )?snuffer|wick (?:trimmer|adjuster|dipper)"],
  [CANDLES, "Candle holders", "(?:candle|taper|tea ?light|votive|pillar)s?(?: candle| & [a-z ]+)? ?(?:holder|stand|ring|plate|lantern)|candlestick|candelabra|candleholder"],
  [CANDLES, "Candles", "candle(?:s? (?:tin|jar|pair|refill|set|gift set|bundle|variety bundle))?|taper(?: (?:set|bundle|variety bundle))?|tea ?light|votive|tealight box"],
  [CANDLES, "Wax melts", "wax melt|wax tart"],
  [CANDLES, "Diffusers and room sprays", "(?:oil|reed|scent|room|car) diffuser|diffuser|room (?:spray|mist)|linen (?:spray|mist)|aromatherapy mist"],
  [CANDLES, "Incense", "incense(?: (?:stick|cone|holder|burner))?|palo santo"],
  [CANDLES, "Perfume and cologne", "eau de (?:parfum|toilette|cologne)|perfume(?: oil)?|cologne"],
  [CANDLES, "Essential oils", "(?:essential|fragrance|aroma) oils?(?: blend| roll-?on| set| roller)*|aromatherapy"],
  [LIGHTING, "Bulbs", "(?:light )?bulb"],
  [LIGHTING, "Lampshades", "lamp ?shade|(?:glass|metal|linen|pendant) shade"],
  [LIGHTING, "Table and desk lamps", "(?:table|desk|bedside|task|portable|rechargeable|clamp|clip) (?:lamp|light)"],
  [LIGHTING, "Floor lamps", "floor (?:lamp|light)"],
  [LIGHTING, "Chandeliers", "chandelier"],
  [LIGHTING, "Wall lights", "sconce|wall (?:lamp|light)|swing arm (?:lamp|light)|vanity light|gooseneck (?:barn )?light|barn light"],
  [LIGHTING, "Ceiling lights", "flush ?mount(?: light)?|ceiling (?:lamp|light)|semi-?flush(?: mount)?(?: light)?"],
  [LIGHTING, "Pendant lights", "(?:mini )?pendant(?: (?:lamp|light|lighting))?|suspension (?:lamp|light)"],
  [LIGHTING, "Post and path lights", "post (?:mount )?light|path(?:way)? light|bollard(?: light)?|lamp ?post"],
  [LIGHTING, "Other lights", "lamp|lantern|night ?light|string light"],
  [RUGS, "Rug pads", "rug (?:pad|gripper)|rug underlay"],
  [RUGS, "Stair treads", "stair tread"],
  [RUGS, "Doormats", "door ?mat|entry mat|entrance mat|welcome mat|shag mat|(?:woven )?floor ?mat|utility mat"],
  [HOME, "Bath mats", "bath (?:mat|rug)|shower mat"],
  [RUGS, "Rugs", "rug|floor runner|hall(?:way)? runner|runner rug|carpet(?! freshener)|kilim|dhurrie|(?:machine|hand)[- ](?:made|tufted|knotted|loomed|woven|braided)|indoor/outdoor (?:bordered|base)"],
  [KITCHEN, "Kitchen towels", "(?:tea|dish|kitchen|bar|paper|unpaper|flour sack) ?towel(?: set)?|dish ?towel|dish ?cloth|torchon"],
  [KITCHEN, "Table linens", "chemin de table|set de table|nappe|serviette|table ?cloth|place ?mat|table (?:runner|mat|linen)|(?:cloth |cocktail |dinner |linen )?napkin(?: set)?|table mat set"],
  [BEDDING, "Mattress toppers and pads", "mattress (?:topper|pad|protector|cover|encasement|overlay)|bed topper|topper|futon"],
  [BEDDING, "Bed bases", "mattress foundation|box ?spring|adjustable (?:bed )?base|(?:mattress|bed) (?:foundation|base)|slat(?:ted)? (?:base|foundation)"],
  [BEDDING, "Mattresses", "mattress"],
  [BEDDING, "Pillowcases and shams", "pillow ?case(?: set)?|(?:pillow )?sham(?: set)?|pillow ?slip"],
  [BEDDING, "Pillow and cushion covers", "(?:pillow|bolster) (?:cover|protector)"],
  [BEDDING, "Duvet covers", "duvet cover(?: set)?|housse de couette|duvet set"],
  [BEDDING, "Duvets and comforters", "(?:down |bed )+inserts?(?: bundle)?|duvet(?: insert)?|comforter(?: set)?|eiderdown"],
  [HOME, "Towels", "bath sheet"],
  [BEDDING, "Sheets", "sheet(?: set)?|bed sheet(?: set)?|sheets & pillowcases"],
  [BEDDING, "Quilts and coverlets", "quilt(?: set)?|coverlet|bedspread|matelass[eé]|bed cover|jet[eé] de lit|bed runner|bed ?skirt|dust ruffle"],
  [BEDDING, "Blankets and throws", "blanket|throw"],
  [BEDDING, "Bedding sets", "bedding(?: set| bundle)?|bed set|bed(?:ding)? bundle"],
  [HOME, "Throw pillows and cushions", "(?:throw|decorative|accent|lumbar|floor|outdoor) (?:pillow|cushion)(?: cover)?"],
  [FURNITURE, "Furniture cushions and covers", "coussin de chaise|(?:seat|back|chair|bench|deep seating|ottoman|chaise|rocker|swing|loveseat|sofa|stool|adirondack)[a-z/ ]* ?(?:cushion|pad|pillow)|furniture cover|slip ?cover|(?:headrest|lumbar) pillow|(?:chair|sofa|table|bench|grill|sectional) cover"],
  [HOME, "Throw pillows and cushions", "cushion(?: cover)?"],
  [BEDDING, "Pillows", "pillow(?: insert)?|bolster"],
  [HOME, "Towels", "(?:bath |hand |beach |guest |face )?towel(?: set)?|wash ?cloth|bath sheet"],
  [HOME, "Toilet paper and tissues", "toilet (?:paper|tissue)|bath(?:room)? tissue|(?:facial )?tissue"],
  [HOME, "Trash and compost bags", "(?:trash|compost|garbage|produce|kitchen trash|pet waste) (?:bag|liner)|bin liner"],
  [HOME, "Gift wrap", "gift wrap|wrapping paper|gift bag|(?:holiday )?ribbon(?: set)?"],
  [HOME, "Shower curtains", "shower curtain"],
  [HOME, "Curtains", "rideau|curtain|drape|drapery|curtain panel"],
  [FURNITURE, "Tables and chairs sets", "(?:dining|bistro|conversation|seating|patio|adirondack|lounge|counter|bar|balcony|chair|chaise|picnic|rocker|farmhouse|sectional|sofa|couch|table)(?: [a-z0-9-]+){0,4} set"],
  [FURNITURE, "Sectionals", "(?:[a-z]+ )?sectional(?: sofa)?|corner sofa|modular sofa|sofa (?:open end|center|armrest|corner|chaise|module)[a-z0-9 ]*"],
  [FURNITURE, "Sofas and loveseats", "sofa(?: bed)?|couch|love ?seat|settee|sleeper sofa|sofa sleeper|daybed|[0-9][- ]?seater|futon frame"],
  [FURNITURE, "Office chairs", "(?:office|desk|task|swivel desk) chair"],
  [FURNITURE, "Rocking chairs", "rocking chair|rocker|glider"],
  [FURNITURE, "Adirondack chairs", "adirondack(?: chair)?"],
  [FURNITURE, "Lounge chairs and chaises", "(?:lounge|club|accent|easy|wing|wingback|deep seating|swivel|occasional|reading|morris|sling|sand|beach) chair|arm ?chair|chaise(?: lounge)?|lounger|recliner|sun ?lounger"],
  [FURNITURE, "Dining and side chairs", "(?:dining |side |arm |counter |stacking |folding |windsor |ladderback |high )*chair|seat"],
  [FURNITURE, "Stools", "(?:bar|counter|step|vanity)? ?stool|barstool"],
  [FURNITURE, "Ottomans and poufs", "ottoman|pouf|footstool|foot ?rest|hassock"],
  [FURNITURE, "Benches and swings", "(?:porch )?swing(?! arm)|bench"],
  [FURNITURE, "Nightstands", "night ?stand|bedside (?:table|chest|cabinet)|night table"],
  [FURNITURE, "Coffee and side tables", "(?:coffee|side|end|accent|sofa|console|cocktail|occasional|nesting|lamp|entry|hall|drink|conversation|tray|martini) table(?: set)?"],
  [HOME, "Desk accessories", "desk (?:organizer|tidy|tray|mat|pad)|wall organizer|pen(?:cil)? (?:holder|cup)"],
  [FURNITURE, "Desks", "(?:writing |standing |campaign |roll ?top |secretary |computer |executive |l-)?desk"],
  [FURNITURE, "Dining and other tables", "table"],
  [FURNITURE, "Beds and headboards", "headboard|bed ?frame|bunk ?bed|loft bed|(?:storage|platform|panel|sleigh|canopy|four poster|trundle) bed|bed"],
  [FURNITURE, "Dressers and chests", "dresser|chest(?: of drawers)?|armoire|wardrobe|chiffonier|lingerie chest|highboy|blanket (?:box|chest)"],
  [FURNITURE, "TV stands", "(?:tv|media|entertainment) (?:stand|console|cabinet|center|unit)|credenza"],
  [FURNITURE, "Cabinets and sideboards", "(?:file |filing |wall |china |corner |bar |storage )?cabinet|side ?board|buffet|hutch|cupboard|bookcase hutch"],
  [FURNITURE, "Shelves and bookcases", "book ?(?:case|shelf|shelves)|shelf|shelves|shelving|shelf library|etagere|wall unit"],
  [FURNITURE, "Coat racks and hall trees", "coat (?:rack|stand|tree)|hall tree|clothes (?:rack|stand)"],
  [HOME, "Mirrors", "mirror"],
  [HOME, "Hooks, knobs and pulls", "hook|knob|(?:drawer |cabinet |door )?pull|peg rail|(?:door )?handle|hook rack"],
  [HOME, "Vases", "vase|bud vase"],
  [HOME, "Watering cans", "(?:bedding|potting|brass|plastic|oval|round) rose|spritzer|houseplant set|(?:one|two|three|four|half)[ -](?:pint|gallon)|starter kit(?=$)|watering can|plant mister|two pint|full monty kit"],
  [HOME, "Pots and planters", "(?:flower ?|plant ?|garden ?)?pot|planter|plant (?:stand|box)|window box|saucer"],
  ["Baby and kids", "Moses baskets", "moses basket"],
  [HOME, "Baskets and storage", "(?:storage |laundry |bolga |waste ?)*basket|hamper|storage (?:box|bin)|bin|crate"],
  [HOME, "Clocks", "clock"],
  [HOME, "Frames and wall art", "(?:picture |photo )?frame|wall (?:art|hanging|decor)|tapestry|art basket"],
  [HOME, "Suncatchers", "suncatcher"],
  [HOME, "Ornaments and decorations", "ornament|garland|wreath|stocking|tree skirt|bauble"],
].map(([category, kind, words]) => ({ category, kind, end: new RegExp(`(?:^|[^a-z])(?:${words})e?s?(?: sets?)?$`), any: new RegExp(`(?:^|[^a-z])(?:${words})e?s?(?![a-z])`) }))

// Garden things are read from the whole name: "Raised Bed Mix" is no bed, and "Grow Kit" is no repair kit.
const GARDEN = [
  ["Grow kits", /\b(?:grow(?:ing)?|garden(?:ing)?|germination|microgreens?|mushroom|terrarium) kits?\b|\bgrow kit|windowsill planter/],
  ["Soil, compost and fertilizer", /\b(?:potting (?:mix|soil)|garden soil|raised bed (?:mix|soil)|compost(?!able|er| (?:bin|bag|pail|crock|caddy|liner))|mulch|fertilizer|worm castings|plant food|soil (?:mix|amendment))\b/],
  ["Raised beds and greenhouses", /\b(?:raised (?:garden |planter )?beds?(?! (?:soil|mix))|garden beds?(?! (?:soil|mix))|greenhouses?|cold frames?)\b/],
  ["Seeds and bulbs", /\bseeds\b(?! (?:&|and) (?:nuts?|flax))|\bseed (?:bundle|pack|collection|packet)s?\b|\b(?:tulip|daffodil|flower) bulbs?\b/],
  ["Garden tools", /\b(?:trowels?|pruners?|secateurs|garden(?:ing)? (?:tool|glove|hose|fork|shears|apron|rake|spade)s?|hori hori|hand weeder)\b/],
].map(([kind, any]) => ({ category: HOME, kind, any }))
const garden = (name) => GARDEN.find((k) => k.any.test(name.toLowerCase().replace(/[®™]/g, "")))

const LINENS = KINDS.find((k) => k.kind === "Table linens")

// The name without what follows it: a color, a size, "in Oak", "with Arms", "- Set of 4".
const headOf = (name) =>
  // "CH24 | Wishbone Chair": a model number says nothing.
  name.replace(/^[A-Z]{1,5}\d+[A-Z]? ?[A-Za-z ]* \| /, "").toLowerCase().replace(/’/g, "'").replace(/[®™©"″”]/g, "")
    .replace(/\([^)]*\)/g, " ").split(/ \| | [-–—] | — |, | : |: | w\/ |\b(?:with|in|for|by|from|made|filled|on|to|featuring)\b(?! box)/)[0]
    .replace(/\b(?:no\.? ?\d+|\d+(?:\.\d+)?|small|medium|large|xl|mini|square|round|oval|rectangular|rectangle|left|right|renewed|discontinued|[lws]\d*)\s*$/g, "")
    .replace(/[^a-z0-9)éè]+$/, "").trim()
const CARE = /\b(?:cleaner|polish|oil|soap|repair|kit|swatch(?:es)?|sample|gift ?card|assembly|hardware|parts?|plans?|print|map|card|book|freshener|pan|foil|storage bag|beater|adaptor|bracket|caddy|stickers?|toy|doll)s?\b/

export function homeKind(name, type = "") {
  if (/\b(?:table ?cloths?|nappes?)\b|\bnapkins?\b(?! (?:ring|holder))/i.test(name || "")) return LINENS
  const grown = garden(name || "")
  if (grown && !(/\bcandle\b/i.test(name) && grown.kind !== "Grow kits")) return grown
  const head = headOf(name || "")
  // "Gingerbread | Soy Wax Melt", "High Noon - Eau De Parfum".
  const next = headOf(/ (?:\||-|–) (.+)$/.exec(name || "")?.[1] || "")
  const label = String(type || "").toLowerCase().split(">").at(-1).trim()
  const sold = CARE.test(head)
  return (
    (!sold && KINDS.find((k) => k.end.test(head))) ||
    (!sold && next && KINDS.find((k) => k.category === CANDLES && k.end.test(next))) ||
    (!sold && KINDS.find((k) => k.any.test(head))) ||
    (label && KINDS.find((k) => k.end.test(label))) || null
  )
}

export const HOME_CATEGORIES = [FURNITURE, BEDDING, RUGS, LIGHTING, HOME, CANDLES]
// Among these, the name or the shop's label decides. Elsewhere a chair or a candle has to end the name, as in "Honey Candle" listed under food.
const HOMEY = [HOME, FURNITURE]
const PLAIN = /^(?:Candles|Candle holders|Perfume and cologne|Rugs|Doormats|Mattresses|Pillowcases and shams|Quilts and coverlets|Dining and side chairs|Lounge chairs and chaises|Stools|Sofas and loveseats|Sectionals|Coffee and side tables|Table and desk lamps|Floor lamps|Chandeliers|Wall lights|Ceiling lights|Pendant lights|Bulbs|Lampshades)$/
const MAY_LEAVE = [CANDLES, KITCHEN, "Other", "Phones and tech", "Food and drink", "Clothing", "Laundry and cleaning", "Gifts and sets", "Books and paper", "Bath and body"]
export function homeCategory(category, name, type, details = {}) {
  if (HOMEY.includes(category)) {
    const found = homeKind(name, type)
    if (details.mattress_type && found?.category !== BEDDING) return BEDDING
    if (details.rug_construction && found?.category !== HOME) return RUGS
    return found?.category || (/^lighting$/i.test(type || "") ? LIGHTING : category)
  }
  if (!MAY_LEAVE.includes(category)) return category
  if (category === KITCHEN && /^lighting$/i.test(type || "")) return LIGHTING
  const head = headOf(name)
  // "Lamp" alone was read as a phone or computer accessory.
  if (category === "Phones and tech" && /\blamps?$/.test(head)) return LIGHTING
  if (CARE.test(head) || /\b(?:case|mist|lotion|scarf|softener|wax warmer|denim)\b/.test(`${head} ${type}`.toLowerCase())) return category
  const found = KINDS.find((k) => k.end.test(head)) || (/eau de parfum/i.test(name) && { kind: "Perfume and cologne", category: CANDLES })
  if (!found || !PLAIN.test(found.kind) || (/candle/.test(head) && found.category !== CANDLES)) return category
  return category === "Clothing" && found.category === CANDLES && !/candle$/.test(head) ? category : found.category
}
