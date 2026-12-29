// What a product is, for eyewear, sports, toys, pets, bags, jewelry and paper goods. It gives the "Kind of product" filter there.
// Shops label these by brand line or by "Accessories", so the name is read first and the shop's own label second.

const GAMES = "Games and puzzles"
const EYEWEAR = "Eyewear"
const SPORTS = "Sports and outdoors"
const plain = (s) => String(s || "").toLowerCase().replace(/[’`]/g, "'").replace(/[®™©]/g, "")
const rules = (list) => list.map(([kind, words]) => [kind, new RegExp(words)])

// ---- which category
const GLASSES = /\b(?:sun-?glasses|eye-?glasses|reading glasses|optical glasses|blue[- ]light glasses|(?:ski|snow|swim) goggles?)\b/
const GLASSES_TYPE = /^(?:optical|sun|clip-on|progressive|monofocal|contacts-.*|sunglasses|eyewear|eyeglasses|glasses)$/
const NOT_WORN = /\bspf|\blsf|zonne|sonne|sunstick|sunscreen|\b(?:cleaner|tee|t-shirt|sweatshirt|print|poster|earrings?|plush|puzzle|candle|knit(?:ted)?|pattern)\b/
const SPORT = new RegExp(
  "\\b(?:(?:yoga|pilates|exercise|fitness) (?:mat|block|strap|bolster|wheel|ball|ring)s?|(?:soccer|futsal|foot|basket|volley|tennis|pickle|golf|base|rugby|medicine) ?balls?(?! (?:tee|cap|hat|jersey|shorts?|skirt|shirt|shoes?|socks?|puzzle|necklace|earrings?|stickers?|print|case|cards?))|pickleball (?:paddle|weighted|net|ball)s?|(?:tennis|badminton) racke?ts?|golf tees|frisbees?|flying discs?|hammocks?|sleeping bags?|camp(?:ing)? (?:chair|stove|mat|pillow|table|cot)s?|(?:backpacking|camping|\\d-person) tents?|kettlebells?|dumbbells?|resistance bands?|jump ropes?|foam rollers?|push-?up bars?|trekking poles?|(?:ski|snowboard|surf|surfboard|bike chain) (?:wax|lube)|skateboards?|surfboards?|snowshoes?|climbing (?:rope|chalk)s?|carabiner compass|shin guards?|(?:soccer|futsal) (?:gk |protective |knee |elbow )*(?:sleeves|pads|shoe bag|backpack)|mesh ball bag|bike (?:pump|lock|rack|bottle cage)s?|hydration (?:bladder|pack)s?)\\b",
)
const SPORT_TYPE = /^(?:(?:soccer|futsal|beach|freestyle|tennis|pickleball) (?:balls?|courses?)|teamatical|yoga mats?|pickleball paddles?|strength training|snowboard wax|ski wax|climbing ropes?|outdoor games|golf accessories|camping|hammocks?|ebike accessory|ebikes?)$/
const NOT_SPORT = /\b(?:charms?|enamel|bracelets?|wallet|leather|my art|pendants?|necklaces?|earrings?|cufflinks?|snoopy|(?<!yoga )towels?|phone case|painting|scooter|grip tape|henley|jersey|bag pattern|micro|gift (?:set|box)|cleaner|oil|soap|spray|lotion|balm|towel dress|plush|puzzle|knit|yarn|baby|dog|cat|ornament|sticker|mug|infuser|legging|pants?|shorts?|tee|t-shirt|crew ?neck|hoodie|sweat\w*|socks?|hats?|caps?)\b/
const FROM_ANY = ["Clothing", "Other", "Jewelry", "Bags and wallets", "Home and garden", "Gifts and sets", "Phones and tech", "Bath and body", "Baby and kids", "Crafts", "Furniture"]

// Yoga, camping, canoe and hunting gear that a shop left without a group. Read only for products in no other category.
const LOOSE_SPORT = new RegExp("\\b(?:yoga(?! door hanger)|pilates|bolster|foam (?:massage )?roller|cork roller|massage (?:roller|ball)|acupressure|jade (?:voyager|harmony|mushroom|cork|extra|elite|fusion|level)|tapas|travel demo mat|meditation mats?|mat wash|puremat|paddles?(?! (?:skewers?|picks?))|canoes?|kayaks?|portage|outriggers?|float arms|replacement floats|rowing|spring creek|tumpline|tackle|lures?|fly fishing|fishing|hunting|hunters?|skinner|bugout|grizzly creek|anonimus|chest rig|battle rope|rifle|pistol|shell kit|climbing|harness|carabiner|headlamp|therm-a-rest|water purification|fire ?starters?|campfire|bushcraft\\w*|log cot|tarp|captive bar|coliseum fit|sup\\b|paddleboard|hiking trail|camp(?:ing)?)\\b")
const LOOSE_HOME = /\b(?:axes?|hatchets?|splitting (?:wedge|maul)|(?:felling|camp|sven)[- ]?saws?|saws?|sharpening|whetstones?|(?:garden|hand|weeding) (?:hoe|rake|shears)|mini shears|fly swatter|j hooks?|clothesline|zippo|lighter|door hanger|travel tray|agate display)\b/
const LOOSE = [
  ["Crafts", /\b(?:leather|canvas) scrap|\bcrayons?\b|\bpatch(?:es)?\b|\bzipper repair/],
  ["Kitchen and dining", /\b(?:salad servers|masher|sifter|nakiri|pint glass)\b/],
  ["Food and drink", /\bbay (?:laurel )?leaves\b/],
  ["Books and paper", /\bcalendar\b|\blove letter\b|\bguide to\b|\bstickers?\b|\bpadfolio\b|\bpocket folio\b/],
  ["Bags and wallets", /\bgear stash\b|\bgrab-n-go\b|\bcord organizer\b|\bcarrying case\b/],
  ["Shaving and beard", /\b(?:grooming|nostril)\b.*\bscissors\b|\btweezers\b|\b(?:finger|toe)nail clippers\b/],
  ["Shoes", /\bboot laces\b/],
  [SPORTS, LOOSE_SPORT],
  ["Home and garden", LOOSE_HOME],
]

// A jigsaw with this many pieces is for grown-ups unless the listing says it is for children.
const GROWN_PIECES = 250
const FOR_CHILDREN = /\b(?:kids?|child(?:ren)?(?:'?s)?|toddlers?|bab(?:y|ies)|junior|preschool|first|my little)\b/
const PLAYED = /\b(?:board|card|party|family|trivia|dice|word) games?\b|\bplaying cards\b|\bpoker\b|\bcribbage\b|\bchess\b|\bcheckers\b|\bbackgammon\b|\bdominoe?s\b|\bmah.?jong+\b/
function grownGame(n, t, d) {
  const both = `${n} | ${t}`
  if (FOR_CHILDREN.test(both)) return false
  if (/\bjigsaw|\bpuzzles?\b/.test(both)) return pieces(n, t, d) >= GROWN_PIECES
  const ages = list(d?.recommended_age).concat(list(d?.age_range)).map(fromAge).filter((a) => a != null)
  return PLAYED.test(both) && !/\b(?:pretend|costume|shirt|tee|socks?|onesie|bodysuit)\b/.test(both) && (!ages.length || Math.min(...ages) >= 7)
}
function pieces(n, t, d) {
  if (Number(d?.piece_count) > 1) return Number(d.piece_count)
  return Number(/(?<![\d,])(\d{1,2},?\d{3}|\d{2,3})(?:[ -]?pieces?|[ -]?pcs?| xl| parça)\b/.exec(`${n} | ${t}`)?.[1]?.replace(",", "")) || 0
}

export function ownCategory(category, name, type, details) {
  // "Chocolate" is this frame's color.
  if (category === "Food and drink" && plain(type) === "sun") return EYEWEAR
  if (!FROM_ANY.includes(category)) return category
  const [n, t] = [plain(name), plain(type)]
  if (category === "Baby and kids" && grownGame(n, t, details)) return GAMES
  if (!NOT_WORN.test(n) && (GLASSES.test(n) || GLASSES_TYPE.test(t))) return EYEWEAR
  // One maker of glasses labels its cases, cords and cleaner "accessories", in Spanish.
  if (/^(?:accessories|)$/.test(t) && /^(?:funda|cadena|optisau|liquido|líquido|gamuza|kit de limpieza|chain pearl|frame case|photochromic|skylens)\b|\bdriving lenses\b/.test(n)) return EYEWEAR
  if (!NOT_SPORT.test(n) && (SPORT_TYPE.test(t) || SPORT.test(n))) return SPORTS
  // Climbing packs stay with the bags.
  if (t === "climbing gear" && category !== "Bags and wallets") return SPORTS
  if (category === "Other" && !/\bskewers?\b/.test(n)) return LOOSE.find(([, re]) => re.test(n))?.[0] || category
  return category
}

// ---- which kind. Checked in order.
const KINDS = {
  [GAMES]: rules([
    ["Puzzle frames, mats and glue", "\\bpuzzle\\b.*\\b(?:frame|mat|glue|roll|caddy|sorter|sorting|trays?|board|table|keeper|saver|accessory)\\b|\\bjigsaw puzzle accessory|smaller accessory"],
    ["Jigsaw puzzles", "jigsaw|le puzz|\\bpuzzles?\\b"], ["Playing cards", "playing cards?|score pads?|tally sheets?|\\| playing card|card (?:holder|shuffler)|\\bbridge set"], ["Dice, chips and accessories", "\\bdice\\b(?! game)|poker chips"],
    ["Card games", "card games?"], ["Board and party games", "\\bgames?\\b|\\b(?:cribbage|chess|checkers|backgammon|domino|mah.?jong)"],
  ]),
  [EYEWEAR]: rules([
    ["Contact lenses", "\\| contacts-|contact lens"], ["Clip-on lenses", "\\bclip[- ]?ons?\\b"], ["Cases and care", "\\b(?:funda|cadena|gamuza|limpieza|optisau|l[ií]quido|case|cord|chain|cleaner|cloth)\\b"],
    ["Goggles", "goggle"], ["Glasses", "\\b(?:optical|progressive|monofocal|eye-?glasses|reading glasses|blue[- ]light glasses|driving lenses)\\b(?!.*sun-?glasses)"], ["Sunglasses", "\\bsun\\b|sun-?glasses"], ["Glasses", "glasses"],
  ]),
  [SPORTS]: rules([
    ["Electric bikes", "\\| ebikes?$"], ["Bike accessories", "\\bbikes?\\b|\\bebike"], ["Canoe and kayak gear", "\\bcanoe|kayak|portage|bending branches|outrigger|\\| paddles|spring creek|tumpline|paddleboard"], ["Paddles and rackets", "paddles?\\b|\\bracke?ts?\\b"], ["Balls", "balls?\\b(?! (?:pump|bag|net|retriever|& softball gloves))(?!.*gloves)"], ["Yoga mats", "(?:yoga|pilates|exercise|tapas|travel demo|meditation|mushroom) mats?(?! (?:bag|carr|wash|cleaner|tube|wall))|jade (?:voyager|harmony) \\d"], ["Hammocks", "hammock"],
    ["Climbing gear", "climbing|\\bchalk ?(?:bag|bucket)|captive bar"], ["Fishing and hunting", "fishing|tackle|\\blures?\\b|hunt|rifle|pistol|shell kit|skinner|bugout|chest rig"], ["Camping gear", "fire ?starter|headlamp|tarp\\b|therm-a-rest|water purification|bushcraft|log cot|camp|tents?\\b|sleeping bag|trekking|carabiner"], ["Flying discs and outdoor games", "frisbee|flying disc|outdoor games|disk set"], ["Ski, surf and board gear", "\\bski|snow|surf|skateboard|skate wax"],
    ["Exercise gear", "yoga|pilates|bolster|acupressure|roller|massage|sandbag|battle rope|kettlebell|dumbbell|resistance band|jump rope|foam roller|push-?up|strength training|fitness"], ["Team and training gear", "teamatical|shin guards?|(?:soccer|futsal) (?:gk |protective |knee |elbow )*(?:sleeves|pads|shoe bag|backpack)|ball bag|training|coach|goal|captain|court"],
  ]),
  "Baby and kids": rules([
    ["Puzzles", "jigsaw|\\bpuzzles?\\b|yapboz"], ["Board and card games", "\\b(?:board|card|party|family) games?\\b|\\bboard games?\\b"], ["Scooter and bike parts", "\\| .*\\bspares\\b"], ["Helmets and pads", "helmet|knee and elbow"],
    ["Scooter and bike accessories", "\\| (?:acc |ebike accessory)|(?:scooter|bike) (?:bell|basket|bag|lock)"], ["Balance bikes, bikes and trikes", "balance bike|\\btrikes?\\b|tricycle|gbike|kids' bike|kids bike"], ["Scooters", "\\| scooter|\\bscooters?\\b"], ["Wagons and ride-ons", "\\bwagons?\\b|ride-?on|rocking horse"],
    ["Play couches, mats and tents", "play (?:couch|mat|gym|tent|pen|cube|yard)|playpen|playmat"], ["Car seats and strollers", "car seat(?! coat)|stroller(?! (?:toy|blanket))|baby carrier"],
    ["Rattles and teethers", "rattle|teeth(?:er|ing)"], ["Pacifiers", "pacifier|soother\\b|\\bdummy"], ["Diaper care", "diaper (?:rash|balm|cream|bag|pail)|nappy (?:cream|balm)"],
    ["Wipes", "\\bwipes?\\b(?!.*diapers?\\b)"], ["Diapers", "\\bdiaper|\\bnapp(?:y|ies)\\b"], ["Sunscreen", "sunscreen|\\bspf\\b"], ["Tooth care", "tooth|dental"],
    ["Bath toys", "bath toy|rubber duck"], ["Soft toys and dolls", "plush|ragdoll|\\bdolls?\\b|soft toy|stuffed|cuddl[ey]|teddy|\\| (?:active|others) - \\d+ cm|- \\d+(?:[.,]\\d+)? ?cm -"],
    ["Bottles, cups and feeding", "\\bbottles?\\b(?!.*(?:wash|lotion|shampoo))|\\bbibs?\\b|feeding|weaning|sippy|\\b(?:suction|toddler|kids) (?:bowl|plate|cup)|\\bspoons?\\b|nipple|lunch ?box"],
    ["Putty and slime", "\\bputty\\b|\\bslime\\b"], ["Name trains and toy trains", "nametrains?\\b|\\btrains?\\b(?!.*(?:shirt|tee|bodysuit|pajama|scoot))"], ["Toy cars, trucks and planes", "\\b(?:trucks?|tractors?|dumper|bulldozer|fire engine|school bus|race ?cars?|racers?|airplane|cargo plane|helicopter|seacopter|submarine|people mover|rocket)\\b(?!.*(?:shirt|tee\\b|bodysuit|pajama|puzzle|blanket|sheet|helmet|bib|scooter))|\\| rollers$"],
    ["Building and wooden toys", "\\bblocks?\\b|uncle goose|chatterblocks|yo-?yos?\\b|dreidel|push ?around|\\bscoot\\b|ring toss|nubble|building set|wooden (?:toy|train|animal)|stack(?:er|ing)|magnetic tiles|shape sorter"], ["Arts and crafts", "crayon|easel|art kit|art paper|colou?r-your-own|my (?:jersey|dog), my art|colou?ring|\\bpaints?\\b|craft kit|activity kit|flower press"], ["Other toys", "\\btoys?\\b|\\bplaythings?\\b"],
    ["Moses baskets and mattresses", "moses basket|mattress(?!.*(?:sheet|protector|pad))"], ["Sheets, swaddles and blankets", "crib sheet|bassinet sheet|sheet|swaddle|blanket|sleep ?(?:sack|ing bag)|quilt|burp cloth|lovey|blankie"],
    ["Nursery and kids' furniture", "\\bcrib\\b|bassinet|dresser|high ?chair|\\bdesk\\b|\\btable\\b|\\bchairs?\\b|adirondack|\\bstool\\b|bookshelf"],
    ["Hair and body care", "shampoo|conditioner|\\bwash\\b|soap|lotion|cream|\\boil\\b|balm|powder|detangl|bubble bath|bath bomb|salve|skin care"],
    ["Clothing", "\\b(?:tees?|t-shirts?|shirts?|bodysuits?|snappies|onesies?|rompers?|dress(?:es)?|pants?|leggings?|bloomers?|shorts?|socks?|pajamas?|pjs|hoodies?|sweat(?:er|shirt)s?|jackets?|cardigans?|hats?|beanies?|booties|coats?|coveralls?|one-piece|skirts?|underwear|swimsuits?|mittens|sleepers?|jumpsuits?|tanks?|tops?|crews)\\b"],
    ["Gift sets", "gift set|bundle|starter (?:set|kit)|\\bset\\b"],
  ]),
  Pets: rules([
    ["Bow ties, bandanas and scarves", "bow ties?\\b|lady (?:dog )?bow|bandana(?!.*(?:key|lead|leash))|\\bscarf\\b"], ["Flea, tick and bug care", "flea|\\btick\\b|mosquito|repellent|midge"], ["Waste bags and litter", "(?:waste|poop?|pick-?up) bags?|poop? bag|pickup pal|pick up (?:disposal|carrier)|litter|pickups|pee pads?"], ["Odor and stain removers", "(?:stain|odou?r).*(?:remover|eliminator|neutrali)|carpet|surface cleaner|cleaner for pets"],
    ["Toys", "\\btoys?\\b|frisbee|\\bballs?\\b|chew stick|scratcher|\\btug\\b|catnip|kicker|cat tower|\\becoin\\b"], ["Beds and blankets", "\\bbeds?\\b|matelas|blanket|cushion"], ["Collars, leads and harnesses", "\\bcollars?\\b|\\bleash|\\bleads?\\b|harness|martingale|walk set|\\bid tag"], ["Coats and sweaters", "\\b(?:dog|cat|pet)(?: [a-z]+)? (?:jacket|poncho|hoodie|vest)|(?:dog|pet) \\| .*jacket|\\bsk .*jacket|\\bsweaters?\\b|\\bhood\\b|\\bcoat\\b(?! (?:masque|care|spray|oil|&|and)).*\\| .*(?:boutique|apparel|wishlist)|waxed dog coat|(?:dog|tweed|denim) coat|raincoat|slicker|robe|puffers, hoodies"],
    ["Bowls and feeders", "\\bbowls?\\b|feeder|lick mat|\\bemat\\b|\\betray\\b|treat jar|water fountain|\\b(?:dog|cat|pet) dish"], ["Tooth and ear care", "dental|(?<!hounds)tooth|\\bears?\\b"], ["Paw and skin balms", "(?<!west )\\bpaws?\\b|\\bnose\\b|balm|skin cream|(?<!peanut |cocoa |almond )butter\\b(?!.*treat)"],
    ["Carriers and travel", "carrier|\\bcrates?\\b|perch|travel mat|car seat"], ["Key rings and gifts", "key ?(?:ring|chain)|gift (?:set|bag|basket)|garland|stocking"], ["Brushes and grooming tools", "brush|\\bcomb\\b|\\brake\\b|nail (?:file|clipper)|trimmer"], ["Shampoo and grooming", "shampoo|conditioner|\\bwipes?\\b|cologne|perfume|grooming|detangl|coat (?:masque|care|spray)|deodori|fragrance|\\bwash\\b"],
    ["Vitamins and supplements", "supplement|vitamin|probiotic|\\bcbd\\b|calming|joint|\\bhemp\\b|omega|drops|capsules|chewables|soft chews|tincture"], ["Treats", "treats?\\b|\\bchews?\\b|jerky|freeze dried|bone\\b|biscuits?"], ["Food", "\\bfood\\b|kibble|broth|topper"],
  ]),
  "Bags and wallets": rules([
    ["Key rings and charms", "key ?(?:ring|chain)|\\bcharm\\b|key fob|lanyard"], ["Wallets and card cases", "wallet|billfold|checkbook|rfid|card ?(?:holder|case)|coin purse|money clip|bifold|bi-fold|passport"], ["Laptop and tablet sleeves", "(?:laptop|tablet) (?:sleeve|case)"],
    ["Food storage bags", "(?:food|snack|sandwich|produce|bread|bulk|bin) bags?|stand up"], ["Lunch and cooler bags", "\\blunch|cooler|insulated|beverage bucket"], ["Wine and gift bags", "wine|gift bag"], ["Luggage tags and straps", "luggage tag|gift tag|camera strap|guitar strap|shoulder strap|zipper pull|cord pull|pull tabs"], ["Bike and canoe packs", "pannier|handlebar|canoe pack|portage pack|bike bag|saddle ?bag"], ["Trays, boxes and cases", "valet tray|keepsake box|(?:glasses|eyeglass|rifle|pistol|camera|storage) (?:case|sleeve|bag)|tool roll|watch roll|sheath|holster|bottle sleeve"], ["Briefcases", "brief(?:case)?s?\\b|laptop folio|padfolio"], ["Backpacks", "backpack|haversack|scout pack|cruiser pack|utility pack|canvas pack|day ?pack|rucksack|\\bsac à dos"],
    ["Belt bags and slings", "belt bag|fanny|phanny|sling|hip (?:pack|bag)|waist (?:pack|bag)|bum bag"], ["Travel and duffel bags", "duffe?l|weekender|suitcase|luggage|garment bag|travel bag|gym bag"], ["Toiletry and makeup bags", "toiletry|cosmetic|makeup|wash bag|dopp"],
    ["Crossbody and shoulder bags", "cross ?body|shoulder|messenger|satchel|baguette"], ["Clutches and evening bags", "clutch|wristlet|evening bag"], ["Totes", "\\btotes?\\b|cabas|shopper|grocery|market bag|shopping bag"], ["Pouches", "pouch|pochette|trousse|packing cube|pencil (?:case|bag)|organi[sz]er|zip(?:per)? bag"], ["Handbags", "handbag|purse|bucket bag|\\bbags?\\b"],
  ]),
  Jewelry: rules([
    ["Watches", "\\bwatch(?:es)?\\b"], ["Earrings", "earrings?|ear climbers?|ear hooks?|huggies|french clips|\\bdrops\\b|\\bstuds?\\b|\\bhoops?\\b|ear cuff"], ["Necklaces and pendants", "necklace|pendant|\\bchain\\b(?!.*bracelet)|choker|locket"], ["Bracelets and anklets", "bracelet|bangle|\\bcuff\\b|anklet"],
    ["Charms", "\\bcharms?\\b|enhancer bead"], ["Key rings", "key ?(?:ring|chain)"], ["Pins and brooches", "\\bpins?\\b|brooch|\\bbolo\\b"], ["Rings", "\\brings?\\b|\\bband\\b"], ["Jewelry sets", "jewelry set|\\bset - (?:gold|silver)|\\| bundle"], ["Tie bars and collar stays", "tie bar|collar stay|ties & collars|cufflink"], ["Jewelry boxes and care", "jewel(?:le)?ry (?:box|case|dish|clean|roll|stand)|polishing"],
  ]),
  "Books and paper": rules([
    ["Gift cards", "gift ?cards?\\b"], ["Calendars and planners", "calendar|planner|agenda"], ["Coloring and activity books", "colou?ring|activity book|sticker book"], ["Cookbooks", "cook ?books?|recipes?"], ["Notebooks and journals", "notebook|journal|sketch ?book|notepad|diary"],
    ["Cards and envelopes", "greetings? ?cards?|\\bcards?\\b|envelope|postcard|stationery"], ["Stickers and labels", "stickers?|decals?|labels?\\b"], ["Pens and pencils", "pencils?|\\bpens?\\b|marker|eraser|sharpener"], ["Prints and posters", "\\bprints?\\b|poster|\\bmaps?\\b|\\bart\\b"], ["Books", "\\bbooks?\\b|autobiography|magazine|history|paperback|hardcover"],
  ]),
}
export const KIND_CATEGORIES = Object.keys(KINDS)
export function kindOf(category, name, type) {
  const own = KINDS[category]
  const [n, t] = [plain(name), plain(type)]
  // The jigsaw's subject or a brand name can sound like another kind, so the last words of the label are only read when the name says nothing.
  const both = `${n} | ${t}`
  const strict = category === "Baby and kids" || category === "Pets" || category === EYEWEAR || category === SPORTS
  if (!own) return null
  return (strict ? own.find(([, re]) => re.test(both)) : own.find(([, re]) => re.test(n)) || own.find(([, re]) => re.test(t)))?.[0] || null
}

// ---- filters read from the name and the stated details
const pick = (list, s) => list.filter(([, re]) => re.test(s)).map(([label]) => label)
const band = (n, steps) => steps.find(([max]) => n <= max)[1]
const list = (v) => [v ?? []].flat().map((x) => (typeof x === "object" ? x?.original : x)).filter(Boolean).map(String)

const SHAPES = [["Aviator", /aviator/], ["Cat eye", /cat[- ]?eye/], ["Round", /\bround\b|\bcircle\b/], ["Oval", /\boval\b/], ["Square", /\bsquare\b/], ["Rectangle", /rectang/], ["Butterfly", /butterfly/], ["Shield or wrap", /shield|\bwrap/], ["Hexagon", /hexagon|geometric/]]
const FRAMES = [["Metal", /\bmetal\b|steel|titanium|aluminum/], ["Acetate", /acetate/], ["Wood", /\bwood|bamboo/], ["Plastic", /plastic|nylon|polycarbonate|\btr-?90\b/], ["Plant-based plastic", /plant-based|biodegradable|compostable|bio-?plastic|flax/], ["Rimless", /rimless/]]
const LENSES = [["Polarized", /polari[sz]ed/], ["Mirrored", /mirror/], ["Gradient", /gradient|\bgrad\b/], ["Blue light", /blue[- ]?(?:light|block)/], ["Light-adjusting", /photochromic|transition/], ["Progressive", /progressive/], ["Single vision", /monofocal|single vision/], ["For astigmatism", /toric/], ["Night driving", /night[- ]driving|\byellow\b.*clip|clip.*\byellow\b/], ["Clear", /clear lens/]]
const PLAYS = [
  ["Soccer and futsal", /soccer|futsal|teamatical|freestyle ball|beach ball/], ["Yoga and pilates", /yoga|pilates/], ["Pickleball", /pickle ?ball/], ["Tennis", /tennis/], ["Golf", /\bgolf/], ["Basketball", /basketball/], ["Cycling", /\be?bikes?\b|cycling/],
  ["Camping and hiking", /camp|hammock|sleeping bag|hik|trek|carabiner|backpacking/], ["Skiing and snowboarding", /\bski|snowboard/], ["Climbing", /climbing/], ["Surfing and skating", /surf|skate/], ["Strength training", /strength|kettlebell|dumbbell|push-?up|resistance/],
]
const LEASH = [[3.9, "Up to 3 ft"], [4.9, "4 ft"], [5.9, "5 ft"], [6.9, "6 ft"], [Infinity, "Over 6 ft"]]
const PET_SIZES = { s: "Small", small: "Small", m: "Medium", medium: "Medium", l: "Large", large: "Large", "x-small": "XS", "x-large": "XL", "xx-large": "2XL", xxl: "2XL" }
const METALS = [["Sterling silver", /sterling|\b925\b/], ["Gold filled", /gold[- ]fill(?:ed)?\b/], ["Gold plated", /gold[- ](?:plated|dipped|vermeil)|vermeil/], ["Solid gold", /\b(?:10|14|18|22)kt?\b(?!.*(?:plated|fill|dipped))|solid gold/], ["Stainless steel", /stainless/], ["Brass", /\bbrass\b/], ["Copper", /\bcopper\b/], ["Bronze", /\bbronze\b/], ["Titanium", /titanium/], ["Platinum", /platinum/]]
const STONES = [["Mother of pearl", /mother[- ]of[- ]pearl/], ["Pearl", /(?<!mother[- ]of[- ])\bpearls?\b/]].concat("turquoise quartz onyx jasper amethyst jade aquamarine agate lapis diamond sapphire ruby emerald garnet opal moonstone labradorite howlite citrine malachite topaz peridot amber moissanite coral carnelian obsidian tourmaline".split(" ").map((s) => [s[0].toUpperCase() + s.slice(1), new RegExp(`\\b${s === "ruby" ? "rub(?:y|ies)" : s + "s?"}\\b`)]))
const PIECES = [[99, "Up to 99"], [499, "100 to 499"], [500, "500"], [999, "501 to 999"], [1000, "1000"], [Infinity, "Over 1000"]]
const TOY = /^(?:Puzzles|Board and card games|Helmets and pads|Balance bikes, bikes and trikes|Scooters|Wagons and ride-ons|Play couches, mats and tents|Rattles and teethers|Bath toys|Soft toys and dolls|Building and wooden toys|Arts and crafts|Other toys)$/
const FROM_AGE = [[0.9, "From birth"], [1.9, "From 1 year"], [2.9, "From 2 years"], [3.9, "From 3 years"], [5.9, "From 4 or 5 years"], [7.9, "From 6 or 7 years"], [11.9, "From 8 to 11 years"], [Infinity, "From 12 years"]]
// The youngest age a toy is meant for, in years: "ages 3+", "6-12 months", "18m+", "5-12 year".
export function fromAge(text) {
  const s = plain(text).replace(/(\d)\s*(?:–|—|to)\s*(?=\d)/g, "$1-")
  const m = /\bages? (\d+(?:\.5)?)(?:-\d+)?\s*(?:\+|and up)?\s*(m(?:o|onths?)?\b)?/.exec(s) || /(?<![\d.])(\d{1,2})(?:-\d{1,2})?\s*\+?\s*(m(?:o|os|onths?)?\b|y(?:rs?|ears?)?\b)/.exec(s) || /^(\d{1,2})\s*(?:\+|and up)$/.exec(s) || /\b(?:kids|children) (\d{1,2})\+/.exec(s)
  return m ? Number(m[1]) / (/^m/.test(m[2] || "") ? 12 : 1) : null
}
const LONGEST = [[8, "Up to 8 in"], [12, "9 to 12 in"], [16, "13 to 16 in"], [20, "17 to 20 in"], [Infinity, "Over 20 in"]]
// The longest side in inches, whichever order the shop writes them in: "12\" x 16\" x 4\"", "30 x 42 cm".
export function longestSide(text) {
  // Several sizes in one text have no single answer.
  const s = plain(text).replace(/[”″“]|''/g, '"').replace(/(\d+) (\d)\/(\d)/g, (_, a, b, c) => String(+a + b / c))
  const all = [...s.matchAll(/(\d+(?:\.\d+)?)\s*("|in\b|inch(?:es)?|cm|mm)?\s*(?:[a-z]{1,6}\b)?\.?\s*[x×]\s*(\d+(?:\.\d+)?)\s*("|in\b|inch(?:es)?|cm|mm)?(?:\s*(?:[a-z]{1,6}\b)?\.?\s*[x×]\s*(\d+(?:\.\d+)?)\s*("|in\b|inch(?:es)?|cm|mm)?)?/g)]
  if (all.length !== 1) return null
  const [, a, ua, b, ub, c, uc] = all[0]
  const unit = uc || ub || ua || (/\bcm\b/.test(s) ? "cm" : /\bmm\b/.test(s) ? "mm" : /"|\binch/.test(s) ? "in" : "")
  if (!unit) return null
  const n = Math.max(...[a, b, c].filter(Boolean).map(Number)) / (unit === "cm" ? 2.54 : unit === "mm" ? 25.4 : 1)
  return n >= 2 && n <= 60 ? n : null
}
const liters = (s) => Number(/(?<![\d.])(\d{1,3}(?:\.\d+)?)\s?(?:l|liters?|litres?)\b/i.exec(s)?.[1]) || null

export function kindFacets(p, out) {
  const { category, name, type, details: d } = p
  const n = plain(name)
  const put = (k, values) => values.length && (out[k] = [...new Set(values)])
  if (category === EYEWEAR) {
    const kind = kindOf(category, name, type)
    const about = [n, plain(type), ...list(d.model).map(plain)].join(" ; ").replaceAll("-", " ").replace("cat eye", "cateye")
    if (kind !== "Contact lenses" && kind !== "Cases and care") {
      put("frame_shape", pick(SHAPES, [n, ...list(d.shape).map(plain)].join(" ; ")))
      put("frame_material", pick(FRAMES, [n, ...[d.material, d.materials, d.material_percentages].flatMap(list).map(plain)].join(" ; ")))
      put("frame_size", pick([["Small", /^(?:s|small)$|\bsmall\b/], ["Medium", /^(?:m|medium)$|\bmedium\b/], ["Large", /^(?:l|large)$|\blarge\b/]], [n, ...list(d.size).map(plain)].join(" ; ")))
    }
    if (kind !== "Cases and care") put("lens_type", pick(LENSES, about))
    delete out.shape
  }
  if (category === SPORTS) {
    put("sport", pick(PLAYS, `${n} ; ${plain(type)}`))
    if (kindOf(category, name, type) === "Balls") put("ball_size", [d.sizes_available, d.size].flatMap(list).concat(/\bsize \d\b/.exec(n)?.[0] || []).map((s) => /^(?:size )?([1-7])$/i.exec(s.trim())?.[1]).filter(Boolean).map((s) => `Size ${s}`))
    const mm = /\bmats?\b/.test(n) && Number(/(\d+(?:\.\d+)?) ?mm\b/.exec(n)?.[1])
    if (mm) out.thickness = [`${mm} mm`]
  }
  if (category === GAMES) {
    const count = kindOf(category, name, type) === "Jigsaw puzzles" && pieces(n, plain(type), d)
    if (count) out.puzzle_pieces = [band(count, PIECES)]
    const ages = [...list(d.recommended_age), ...list(d.age_range)].map(fromAge).filter((a) => a != null)
    if (ages.length) out.toy_age = [band(Math.min(...ages), FROM_AGE)]
    for (const k of ["age_range", "clothing_size", "width", "height", "depth", "gender_or_audience"]) delete out[k]
  }
  if (category === "Baby and kids") {
    const kind = kindOf(category, name, type)
    if (TOY.test(kind || "")) {
      // Clothing ages and toy ages are two different questions.
      const ages = [...list(d.recommended_age), ...list(d.age_range), name].map(fromAge).filter((a) => a != null)
      delete out.age_range
      delete out.clothing_size
      if (ages.length) out.toy_age = [band(Math.min(...ages), FROM_AGE)]
    }
    const count = kind === "Puzzles" && pieces(n, plain(type), d)
    if (count) out.puzzle_pieces = [band(count, PIECES)]
  }
  if (category === "Pets") {
    // A dog coat's size is a pet size. Ages such as "0-3 months" are not.
    if (!out.pet_size && out.clothing_size) put("pet_size", [out.clothing_size].flat().filter((v) => /^(?:X*S|M|X*L|\d*XL|One size)$/.test(v)).map((v) => ({ S: "Small", M: "Medium", L: "Large" })[v] || v))
    delete out.clothing_size
    // "M - 14-19”", "Large: Back Length 25″", "Medium 28 x 36".
    const said = [d.sizes_available, d.size].flatMap(list).map((v) => /^(xxs|xs|s|m|l|xl|xxl|[2-6]xl|x-small|small|medium|large|x-large|xx-large)(?: ?[-–:(]| \d|$)/i.exec(String(v).trim())?.[1]?.toLowerCase()).filter(Boolean)
    if (/\b(?:leash|lead)(?:es|s)?\b/.test(n)) {
      const feet = [name, ...list(d.sizes_available), ...list(d.size), ...list(d.length)].map((v) => /(?<![\d./])(\d{1,2}(?:\.\d)?) ?-?(?:feet|foot|ft\b|['′’](?!\d))/i.exec(String(v))?.[1]).filter(Boolean).map(Number).filter((v) => v >= 1 && v <= 50)
      if (feet.length) put("leash_length", feet.map((v) => band(v, LEASH)))
    }
    if (said.length) put("pet_size", [...(out.pet_size || []), ...said.map((v) => PET_SIZES[v] || v.toUpperCase())])
  }
  if (category === "Pets" && !out.pet_size) put("pet_size", pick([["Small", /\bsmall(?:-sized)? (?:dog|breed|pet)/], ["Medium", /\bmedium(?:-sized)? (?:dog|breed|pet)/], ["Large", /\b(?:extra[- ])?large(?:-sized)? (?:dog|breed|pet)/]], n))
  if (category === "Bags and wallets") {
    const sides = [["width", "height", "depth"].map((k) => out[k]).filter((v) => typeof v === "number")].filter((v) => v.length > 1).map((v) => Math.max(...v))[0] ?? longestSide(list(d.dimensions).join(" ; "))
    if (sides) out.longest_side = [band(sides, LONGEST)]
    const holds = [name, ...list(d.size), ...list(d.sizes_available), ...list(d.volume), ...list(d.capacity)].map(liters).filter((l) => l >= 3 && l <= 120)
    if (holds.length) out.bag_capacity = [...new Set(holds.map((l) => band(l, [[10, "Up to 10 liters"], [20, "11 to 20 liters"], [35, "21 to 35 liters"], [Infinity, "Over 35 liters"]])))]
    delete out.capacity
  }
  if (category === "Jewelry") {
    if (out.ring_size) put("ring_size", [out.ring_size].flat().map((v) => String(v).replace(/^US /, "")))
    const about = [n, ...[d.metal, d.material, d.materials].flatMap(list).map(plain)].join(" ; ")
    const found = pick(METALS, about)
    // "Gold" alone may be the color or the plating, so it is kept only when nothing says more.
    const loose = list(d.metal).map((m) => m.toLowerCase()).filter((m) => (m === "gold" || m === "silver") && !found.some((f) => f.toLowerCase().includes(m)))
    put("metal", [...found, ...loose.map((m) => `${m[0].toUpperCase()}${m.slice(1)}, not stated which`)])
    put("stone", pick(STONES, [n, ...list(d.stone).map(plain)].join(" ; ")))
  }
  return out
}
