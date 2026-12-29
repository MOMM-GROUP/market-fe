// What a supplement's own listing says: its kind, what the maker says it is for, how many servings, and which testing it claims.
// Nothing here is a certifier's record. Those come only from the certification lists (see evidence() in values.mjs).

const text = (v) => [v ?? []].flat().map((x) => (typeof x === "object" ? x?.original : x)).filter(Boolean).join(" ; ")
const pick = (rules, s) => rules.filter(([, re]) => re.test(s)).map(([label]) => label)

// Checked in order. Shops label these by form or by line ("tablet", "PROTEINSERIES"), so the name comes first.
const KINDS = [
  ["Bundles", /\b(?:bundle|stack|trio|duo|starter kit|variety pack)\b/],
  ["Prenatal vitamins", /\b(?:prenatal|postnatal)/],
  ["Multivitamins", /\bmulti(?:[- ]?(?:vitamin|mineral)s?)?\b/],
  ["Collagen", /\bcollagen/],
  ["Creatine", /\bcreatine/],
  ["Pre-workout", /\bpre[- ]?work-?out/],
  ["Electrolytes and hydration", /electrolyte|hydrat(?:ion|e)\b/],
  ["Protein", /\bprotein/],
  ["Amino acids", /\b(?:amino|bcaas?|eaas?|(?:l|n)-[a-z]+ine|glutamine|taurine|glycine|theanine)\b/],
  ["Probiotics and prebiotics", /\b(?:pro|pre|syn|post)biotics?\b/],
  ["Omega-3 and fish oil", /omega[- ]?3|fish oil|krill|cod liver|\b(?:dha|epa)\b/],
  ["Mushrooms", /mushroom|lion.?s mane|reishi|cordyceps|chaga|turkey tail/],
  ["Greens and superfoods", /\bgreens\b|superfood|spirulina|chlorella|moringa|sea moss|beet ?root/],
  ["Fiber", /\bfiber|psyllium|inulin/],
  ["Digestive enzymes", /enzyme/],
  ["Minerals", /\b(?:magnesium|zinc|iron|calcium|potassium|selenium|iodine|chromium|copper|trace mineral|minerals?)\b/],
  ["Vitamins", /\bvitamins?\b|\b[dk][23]\b|\bb-?(?:12|6|complex)\b|biotin|folate|folic acid|\bniacin|riboflavin|thiamine|coq10/],
  ["Herbs", /\bherb|ashwagandha|turmeric|curcumin|elderberry|echinacea|ginger|ginseng|rhodiola|maca\b|milk thistle|valerian|berberine|tincture|\bextract\b|\broot\b|\bleaf\b/],
]
export const supplementKind = (name, type = "") => (pick(KINDS, (name || "").toLowerCase())[0] || (!/&/.test(type || "") && pick(KINDS, (type || "").toLowerCase())[0])) ?? null

// Only what the listing says in words. An ingredient alone, such as melatonin, isn't turned into a purpose.
const GOALS = [
  ["Sleep", /\bsleep|\bnight ?time/], ["Energy", /\benerg(?:y|i[sz])/], ["Stress and mood", /stress|anxi|\bmood|\bcalm|relax|cortisol/],
  ["Focus and memory", /\bfocus\b|\bbrain|cognit|memory|nootropic|mental/], ["Immune support", /immun|\bcold (?:and|&) flu/],
  ["Digestion and gut", /digest|\bgut\b|bloat|laxative|constipat|reflux|stomach/], ["Bones and joints", /\bbones?\b(?! broth)|\bjoints?\b|cartilage|skeletal/],
  ["Heart and circulation", /\bheart\b(?!burn)|cardio|circulation|cholesterol|blood pressure/], ["Blood sugar and weight", /blood sugar|glucose support|weight (?:loss|management|control)|metaboli|appetite|fat burn/],
  ["Skin, hair and nails", /\bskin\b|\bhair\b|\bnails\b|\bbeauty\b/], ["Muscle and workouts", /muscle|work-?out|athletic|endurance|sports? nutrition/],
  ["Hydration", /hydrat(?:ion|e|ing)\b/], ["Eyes", /\beyes?\b|\bvision\b|macular/], ["Liver and detox", /\bliver\b(?! oil)|detox|cleanse\b/],
  ["Pregnancy and nursing", /prenatal|postnatal|pregnancy|lactation|breast ?feeding/], ["Hormones and menopause", /menopaus|hormon|\bpms\b|testosterone/],
  ["Allergies and sinuses", /\ballerg(?:y|ies)\b|sinus/],
]
export const healthGoals = (name, type, goals) =>
  // "Suitable for pregnancy" says who may take it, not what it is for.
  pick(GOALS, [name, type, ...[goals ?? []].flat().filter((s) => !/suitable|does not contain|free of/i.test(s))].join(" ; ").toLowerCase())

// Servings in the pack: as stated, or worked out from "60 capsules" and "Serving size: 2 capsules".
const NUMBER = { one: 1, two: 2, three: 3, four: 4 }
const PIECES = "(?:veg(?:etarian|gie|an)? )?(?:capsule|tablet|soft ?gel|gelcap|gumm(?:y|ie)|chew(?:able)?|caplet|lozenge)(?:s|\\(s\\))?"
export function servings(name, d) {
  const said = Number([d.serving_count ?? []].flat()[0])
  if (said > 1) return said
  const size = new RegExp(`^(\\d{1,2}|one|two|three|four) ${PIECES}`, "i").exec(text(d.serving_size).trim())?.[1]?.toLowerCase()
  const each = NUMBER[size] || Number(size)
  const count = pieces(name, d)
  return each && count && count % each === 0 ? count / each : null
}
// Pieces in the bottle. Bottles sold in several sizes have no single answer.
export function pieces(name, d) {
  const units = [d.unit_count ?? []].flat().map((u) => Number(u?.count)).filter((n) => n > 1)
  if (units.length) return new Set(units).size === 1 ? units[0] : null
  const n = Number(/(\d+)\s*(?:count|ct|(?:veg\w* )?(?:capsules|softgels|tablets|gummies|caplets|caps|chews))\b/i.exec(name)?.[1])
  return n > 1 ? n : null
}

// ---- testing the brand claims
const TEST = /\bNSF\b[^.|;]{0,25}certif|certified (?:by )?NSF|certified for sport|NSF\/ANSI 173|USP[- ]verified|informed[- ](?:sport|choice|protein)\b|BSCG|ConsumerLab|\bIFOS\b|clean label project|(?:third|3rd)[- ]party[- ](?:\w+[- ])?(?:test|certified|verif)|(?:third|3rd)[- ]party[- ]verified|independent(?:ly)?[- ](?:lab[- ]?|laboratory )?(?:test|verified)/i
// A store-wide banner, a link to other products, or a sentence about a program or a factory says nothing about this product.
const NOT_THIS = /\bshop (?:all )?(?:NSF|now)|\b(?:see|view|shop) all\b.*(?:products|supplements|certified)|up to \d+% off|free shipping|^canada:|certified for sport\W* gives|rated the|\bclinic\b|clinical study|\bgmp\b|good manufacturing|facilit(?:y|ies)|every other|\bnot (?:yet )?(?:third|3rd|independently|NSF|tested)|\bpending\b|coming soon|(?:raw materials|ingredients) are (?:third|3rd|independently)/i
export function testClaims(marks) {
  const kept = [marks ?? []].flat().map(String).filter((s) => TEST.test(s) && !NOT_THIS.test(s))
    // "NSF Certified: Melatonin may cause drowsiness": only the heading is about testing.
    .map((s) => { const [, head, rest] = /^([^:]{4,60}): (.+)$/s.exec(s) || []; return head && TEST.test(head) && !/test|certif|verif|lab|purity|batch/i.test(rest) ? head : s })
  return [...new Set(kept)]
}
// What each named program tests, from its own description. "NSF Certified" alone could be any of NSF's programs, a factory check included.
const PROGRAMS = [
  [/(?:certified for sport|NSF sport certified)/i, ["testsport", "testlabel"]], [/BSCG/i, ["testsport", "testlabel"]], [/informed[- ](?:sport|choice)\b/i, ["testsport"]],
  [/NSF\/ANSI 173|NSF\W*contents certified|contents certified/i, ["testlabel"]], [/USP[- ]verified|ConsumerLab|\bIFOS\b|informed[- ]protein/i, ["testlabel"]],
  [/clean label project/i, ["testclean"]],
]
export function testEvidence(marks) {
  const kept = testClaims(marks)
  const named = kept.flatMap((s) => PROGRAMS.filter(([re]) => re.test(s)).flatMap(([, keys]) => keys))
  return named.length ? [...new Set(named)] : kept.length ? ["testsay"] : []
}

// ---- free from
// What the listing says is in it. A long list of allergens is usually what it leaves out or what the factory handles, so it isn't read.
const HOLDS = { dairy: /\b(?:whey|casein|(?<!(?:almond|coconut|oat|soy|rice|cashew) )milk(?! thistle)|dairy)\b(?![- ]free)/i, soy: /\bsoy(?:bean)?s?\b(?![- ]free)/i, nut: /\b(?:almond|cashew|peanut|pecan|hazelnut|walnut|tree nut|nut)s?\b(?![- ]free)/i, gluten: /\b(?:wheat|barley|gluten)\b(?![- ]?(?:free|grass))/i, animal: /\b(?:fish|shellfish|eggs?|whey|casein|beef|bone broth|colostrum|collagen peptides|anchov\w+|salmon oil)\b(?![- ]free)/i }
const BLOCKS = { dairy: ["dairy-free", "vegan"], soy: ["soy-free"], nut: ["nut-free"], gluten: ["gluten-free"], animal: ["vegan"] }
export function contradicted(name, d) {
  const allergens = text(d.allergens).replace(/\bcoconuts?\b/gi, "")
  const listed = allergens.split(/[,&;]|\band\b/).filter((s) => /\w/.test(s)).length < 4 && !/free|does not|\bno\b|without/i.test(allergens) ? allergens : ""
  // Flavors such as "Peanut Butter" or "Almond" are in the name, so nuts are only read from the lists.
  const inName = (name || "").replace(/\b(?:vegan|plant[- ]based|animal[- ]free|non[- ]?dairy|alternative)\b.*/i, "")
  const inList = `${listed} ; ${text(d.ingredients)}`
  return Object.keys(HOLDS).filter((k) => HOLDS[k].test(inList) || (/dairy|animal/.test(k) && /\b(?:whey|casein|beef|bone broth|colostrum|collagen peptides)\b/i.test(inName) && HOLDS[k].test(inName))).flatMap((k) => BLOCKS[k])
}
