import fs from "node:fs"
import { mergeSizes } from "./sizes.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import { applyFixes, build, category, grouped } from "./data.mjs"
import { createServer } from "./server.mjs"
import { bedSizes, facets, rugSize, shoeSizes, wearSize } from "./facets.mjs"
import { homeCategory, homeKind } from "./home.mjs"
import { colors, hasSynthetic, madeOf, nameClaims, valuesRecord } from "./values.mjs"
import { mergeRepeats } from "./repeats.mjs"
import { fromAge, kindOf, longestSide, ownCategory } from "./kinds.mjs"
import { healthGoals, supplementKind, testClaims, testEvidence } from "./supplements.mjs"

const uid = "example.com:1"
const store = build({
  origin: "test",
  products: [
    { product_uid: uid, source: "example.com", brand: "Example, LLC", name: "Rose Soap", price: "5.50", currency: "USD", source_url: "https://example.com/a", image_urls: [{ url: "https://example.com/a.jpg" }] },
    { product_uid: "sustaimarket.com:2", source: "sustaimarket", brand: "Other", name: "Mug", product_type: "Kitchen", price: "9", image_urls: [] },
    { product_uid: "example.com:3", source: "example.com", brand: "Example", maker: "Maker Co", sold_for_other_maker: true, name: "Resold Tea", image_urls: [] },
  ],
  details: [
    { product_uid: uid, field: "claims", value: "vegan" },
    { product_uid: uid, field: "claims", value: "organic" },
    { product_uid: uid, field: "made_in", value: "Canada" },
    { product_uid: uid, field: "description", value: "<b>raw</b>" },
  ],
  certifications: [
    { site: "example.com", certification: "B Corp", certifier: "B Lab", scope: "company" },
    { site: "example.com", certification: "EPA Safer Choice", certifier: "EPA", scope: "named product only", certified_product: "ROSE soap" },
    { site: "example.com", certification: "EPA Safer Choice", certifier: "EPA", scope: "named product only", certified_product: "Lemon Soap" },
  ],
  nameMatches: [
    { site: "sustaimarket.com", brand: "Other", certification: "B Corp", certifier: "B Lab", scope: "company" },
    { site: "sustaimarket.com", brand: "Other", certification: "EPA Safer Choice", certifier: "EPA", scope: "named product only" },
  ],
})

const get = (productUid) => store.products.find((p) => p.uid === productUid)

test("one item in several sizes is one product with a size choice", () => {
  const one = (id, name, price, details = {}, more = {}) => ({ id, name, price, currency: "USD", brand: "Acme", soldBy: null, from: "Brand sites", category: "Bath and body", type: null, images: [], shops: [], certifications: [], productCertifications: [], details, ...more })
  const [butter, ...none] = mergeSizes([one("b", "Body Butter 200ml", 40), one("a", "Body Butter 30ml", 12), one("c", "Body Butter 30 ml", 12)])
  assert.equal(none.length, 0)
  assert.deepEqual(butter.sizes.map((s) => [s.id, s.label, s.price]), [["a", "30ml", 12], ["b", "200ml", 40]])
  const r = valuesRecord(butter)
  assert.deepEqual([r.p, r.pm, r.zn, r.z], [12, 40, 2, ["a", "c"]])
  // Different items under one name stay apart.
  const apart = (...l) => assert.equal(mergeSizes(l).length, l.length)
  apart(one("a", "Belt", 20, { gender_or_audience: "men" }), one("b", "Belt", 20, { gender_or_audience: "women" }))
  apart(one("a", "Gel 2 oz", 20, { scent: "mint" }), one("b", "Gel 4 oz", 30, { scent: "rose" }))
  apart(one("a", "Clay Teapot", 199), one("b", "Clay Teapot", 243))
  apart(one("a", "Bar 10g Protein", 3), one("b", "Bar 20g Protein", 3))
  apart(one("a", "2024 Green Tea", 9), one("b", "2025 Green Tea", 9))
  apart(one("a", "Soap 2 oz", 3), one("b", "Soap 4 oz", 5, {}, { brand: "Other" }))
})

test("joins details and brand certifications, and drops unlisted fields", () => {
  const p = get(uid)
  assert.deepEqual(p.details, { claims: ["vegan", "organic"], made_in: "Canada" })
  assert.deepEqual(p.certifications.map((c) => c.certification), ["B Corp"])
  assert.equal(p.brand, "Example")
})

test("serves only this computer, read only", async (t) => {
  const server = createServer(store, 0)
  t.after(() => server.close())
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const { port } = server.address()
  const ask = (path, host = "localhost:0", method = "GET") =>
    new Promise((ok) =>
      http.request({ port, host: "127.0.0.1", path, method, headers: { host } }, (res) => {
        let body = ""
        res.on("data", (d) => (body += d)).on("end", () => ok({ status: res.statusCode, body }))
      }).end(),
    )
  assert.equal((await ask("/api/products", "evil.example")).status, 403)
  assert.equal((await ask("/api/products", "localhost:0", "POST")).status, 405)
  assert.equal((await ask("/photo/..%2F..%2Fsecret")).status, 404)
  assert.equal((await ask("/data.mjs")).status, 404)
  assert.equal((await ask("/app.js")).status, 200)
  const items = JSON.parse((await ask("/api/products")).body)
  assert.equal(items.length, 3)
  assert.deepEqual(items.find((i) => i.n === "Rose Soap").s, ["vegan", "organic"])
  for (const body of [items, JSON.parse((await ask(`/api/product?id=${get("sustaimarket.com:2").id}`)).body)])
    assert.doesNotMatch(JSON.stringify(body), /sustaimarket/i)
})

test("puts products in the narrowest matching category", () => {
  const cases = {
    "Dog Shampoo": "Pets", "Baby Lotion": "Baby and kids", "Beard Oil": "Shaving and beard", "Essential Oil": "Fragrance and candles",
    "Hair Mask": "Hair", "Body Lotion": "Bath and body", "Face Serum": "Face", "Children's Dental Care": "Baby and kids",
    "Menstrual Cup": "Period and intimate care", "Laundry Detergent Sheets": "Laundry and cleaning", "Floor Cleaner": "Laundry and cleaning",
    "Bed Sheet Set": "Home and garden", "Water Bottle": "Kitchen and dining", "Lip Balm": "Face", "Mascara": "Makeup",
  }
  for (const [type, want] of Object.entries(cases)) assert.equal(category(type, ""), want, type)
  assert.equal(category("", "Floor Cleaner - Safe for Babies and Pets"), "Laundry and cleaning")
  assert.equal(category("", "Kid-Friendly Air Freshener"), "Laundry and cleaning")
  assert.equal(category("", "Oak Coffee Table"), "Furniture")
  assert.equal(category("", "wet n wild Body Paint"), "Makeup")
  assert.equal(category("", "Dark Roast Coffee"), "Food and drink")
  assert.equal(category("", "The Coffee Table Book of Tea"), "Food and drink")
  assert.equal(category("", "Kids Shampoo, Safe for Sensitive Skin"), "Baby and kids")
  assert.equal(category("", "Molly's Suds Laundry Powder"), "Laundry and cleaning")
  assert.equal(category("TikTok Bundle", "Spray Sunscreen SPF 30"), "Sun care")
  assert.equal(category("Sale", "Energy Burst Multi-Mineral Body Milk 200ml"), "Bath and body")
  assert.equal(category("Apparel", "Leakproof Seamless Brief"), "Period and intimate care")
  assert.equal(category("Water Bottle", "Leakproof Steel Bottle"), "Kitchen and dining")
  assert.equal(category("Pet Waste Bag", "Leakproof Dog Waste Bags"), "Pets")
  assert.equal(category("Lip Stain", ""), "Makeup")
  assert.equal(category("Swedish Dish Cloth", ""), "Laundry and cleaning")
  assert.equal(category("Zzz", "Zzz"), "Other")
})

test("never shows a shop's certification on another maker's product", () => {
  const p = get("example.com:3")
  assert.deepEqual([p.brand, p.soldBy, p.certifications], ["Maker Co", "Example", []])
})

test("keeps name-only matches apart from certifications", () => {
  const p = get("sustaimarket.com:2")
  assert.deepEqual(p.certifications, [])
  assert.deepEqual(p.possibleMatches.map((c) => c.certification), ["B Corp"])
})

test("doesn't reveal a product's origin in its id or show a price without a currency", () => {
  const p = get("sustaimarket.com:2")
  assert.match(p.id, /^[0-9a-f]{16}$/)
  assert.equal(p.price, null)
  assert.equal(store.byId.size, store.products.length)
})

test("a certificate for one named product stays on that product", () => {
  assert.deepEqual(get(uid).productCertifications.map((c) => c.certified_product), ["ROSE soap"])
  assert.deepEqual(valuesRecord(get(uid)).e.sort(), ["bcorp", "epa"])
  for (const other of ["example.com:3", "sustaimarket.com:2"]) {
    assert.deepEqual(get(other).productCertifications, [])
    assert.equal(valuesRecord(get(other)).e, undefined)
  }
})

test("a company-wide record never counts as a product certificate", () => {
  const p = { ...get(uid), productCertifications: [], certifications: [{ certification: "EPA Safer Choice" }] }
  assert.equal(valuesRecord(p).e, undefined)
})

test("reads colors and single materials", () => {
  assert.deepEqual(colors("Brief in Sage Green"), [["Sage Green", "#a3ad8a"]])
  assert.deepEqual(colors("Soap", ["Star Signs", "Bubblegum Pink"]), [["Bubblegum Pink", "#f78fb8"]])
  assert.deepEqual(colors("Made in Portugal"), [])
  assert.deepEqual(madeOf("Soft cotton", ["100% organic cotton"]), ["cotton"])
  assert.deepEqual(madeOf("", ["95% cotton", "5% elastane"]), ["cotton", "elastane"])
  assert.deepEqual(madeOf("", ["55% linen, 45% bamboo"]), ["bamboo", "linen"])
  assert.equal(madeOf("", ["39% polyester"]), null)
  assert.equal(hasSynthetic("Nylon-free cotton"), false)
  assert.equal(madeOf("Cotton with a polyester lining", ["100% cotton"]), null)
  assert.equal(madeOf("Cotton", null), null)
  // Shell and lining one after the other, then lists that don't add up.
  assert.deepEqual(madeOf("", ["100% polyester", "92% cotton", "8% elastane"]), ["cotton", "elastane", "polyester"])
  assert.equal(madeOf("", ["61% cotton", "8% cotton"]), null)
  assert.equal(madeOf("", ["50% cotton", "80% cotton"]), null)
})

test("reads claims in the name only when they cover the whole product", () => {
  assert.deepEqual(nameClaims("Shampoo - Paraben, Sulfate & Silicone Free, Vegan"), ["paraben-free", "sulfate-free", "silicone-free", "vegan"])
  assert.deepEqual(nameClaims("Iron in Vegetarian Capsules, Non-GMO"), ["non-GMO"])
  assert.deepEqual(nameClaims("Vegan Leather Bag"), [])
  assert.deepEqual(nameClaims("Not Vegan, Synthetic Fragrance Free"), [])
  assert.deepEqual(nameClaims("Fragrance Mist, Cruelty-Free"), ["cruelty-free"])
  const p = { ...get(uid), name: "Vegan Balm", details: { ingredients: "Olive Oil, Beeswax" } }
  assert.equal(valuesRecord(p).s, undefined)
})

test("a product that names an animal ingredient is never counted as vegan", () => {
  const claims = (name, claim = "vegan", ingredients) => valuesRecord({ ...get(uid), name, details: { claims: [claim], ingredients } }).s
  for (const name of [
    "Snail Cream", "Snail Gel", "Snail Gel Facial Serum", "Aloe Lips with Beeswax",
    "Women's Multivitamin 40+ & Omega-3 Fish Oil", "Laundry Detergent & XL Wool Dryer Balls",
    "Hydrolyzed Collagen", "Pro Collagen with Black Pearl",
  ]) assert.equal(claims(name), undefined, name)
  assert.equal(claims("Omega-3 Fish Oil", "vegetarian"), undefined)
  assert.deepEqual(claims("Beeswax Balm", "vegetarian"), ["vegetarian"])
  for (const name of ["Lip Tint - Honey", "Eyeshadow - Pearl", "Collagen Booster Serum", "Milk Makeup Primer", "Vegan Beeswax Alternative", "Steel Wool Pads", "Detergent, Gentle on Wool"])
    assert.deepEqual(claims(name), ["vegan"], name)
})

test("uses the collected group for the category, and keeps a finer one that fits", () => {
  assert.equal(grouped(["shoes"], "Other"), "Shoes")
  assert.equal(grouped(["beauty"], "Hair"), "Hair")
  assert.equal(grouped(["beauty"], "Pets"), "Bath and body")
  assert.equal(grouped(["clothing", "baby_kids"], "Clothing", "Baby Romper"), "Baby and kids")
  assert.equal(grouped(["cleaning", "baby_kids"], "Laundry and cleaning", "Floor Cleaner, Safe for Kids & Pets"), "Laundry and cleaning")
  assert.equal(grouped(["sun", "baby_kids"], "Sun care", "Black Girl Sunscreen SPF 30"), "Sun care")
  assert.equal(grouped(["home", "baby_kids"], "Home and garden", "Pebble Vegan Leather Mat"), "Baby and kids")
  assert.equal(grouped(undefined, "Pets"), "Pets")
  assert.equal(grouped(["furniture"], "Furniture", "Digital Vanity Desk Clock"), "Home and garden")
  assert.equal(grouped(["kitchen"], "Kitchen and dining", "It’s 5 o’clock Somewhere Board"), "Kitchen and dining")
  assert.equal(grouped(["kitchen"], "Kitchen and dining", "Carved Stoneware Vase"), "Home and garden")
  assert.equal(grouped(undefined, "Mouth care", "Wide Tooth Bamboo Comb"), "Hair")
  assert.equal(grouped(undefined, "Mouth care", "Bamboo Toothbrush"), "Mouth care")
})

test("brings differently written sizes together, and prefers the ones in stock", () => {
  assert.deepEqual(["6-12m", "6-12 mo.", "6-12 Months", "XXL", "Medium", "NB", "2T", "14-32"].map(wearSize), ["6-12 months", "6-12 months", "6-12 months", "2XL", "M", "Newborn", "2T", null])
  const read = (category, details) => facets({ category, name: "Thing", details })
  assert.deepEqual(read("Clothing", { clothing_size: ["S", "M", "L"], sizes_available: ["M"] }).clothing_size, ["M"])
  assert.deepEqual(read("Shoes", { shoe_size: ["US 7 | EU 38"] }).shoe_size, ["US 7"])
  assert.deepEqual(read("Shoes", { shoe_size: ["US 7 | EU 38"], gender_or_audience: ["Women"] }).shoe_size, ["Women’s US 7"])
  assert.deepEqual(read("Shoes", { shoe_size: ["9D", "9.5D"] }), { shoe_size: ["US 9", "US 9.5"], shoe_width: ["D (men’s medium)"] })
  assert.deepEqual(read("Shoes", { shoe_width: ["Medium (D)", "Wide (EE)", "narrow"] }).shoe_width, ["D (men’s medium)", "EE (men’s wide)", "Narrow"])
  assert.deepEqual(["m9 / w10.5", "Mens 9-9.5 | Womens 10-10.5", "38", "0-3m", "XL"].map((v) => shoeSizes(v)), [
    ["Men’s US 9", "Women’s US 10.5"], ["Men’s US 9", "Men’s US 9.5", "Women’s US 10", "Women’s US 10.5"], ["EU 38"], ["0-3 months"], ["XL"],
  ])
  assert.deepEqual(read("Hair", { hair_type: ["curly", "coily"], spf: { spf: 30, original: "SPF 30" } }), { hair_type: ["Curly or coily"], spf: ["SPF 30 to 49"] })
  assert.deepEqual(read("Kitchen and dining", { dishwasher_safe: "yes", microwave_safe: "no" }).features, ["Dishwasher safe"])
  assert.equal(read("Clothing", { length: { inches: 40, original: '40" long' } }).length, undefined)
})

test("reads cookware details", () => {
  const read = (details, name = "Pan") => facets({ category: "Kitchen and dining", name, details })
  assert.deepEqual(read({ coating: ["seasoned", "uncoated"], induction: "yes", oven_max_temperature: "550°F", warranty: "limited lifetime warranty" }), {
    coating: ["Seasoned", "Uncoated"], oven_max_temperature: ["500 to 599°F"], warranty: ["Lifetime"], features: ["Works on induction"],
  })
  assert.deepEqual(read({ induction: "no", warranty: "1-year limited warranty" }), { warranty: ["Under 10 years"] })
  assert.deepEqual(read({ warranty: "25 year warranty", capacity: [{ fl_oz: 160, original: "5 Quart" }] }), { capacity: ["Over 3 to 6 quarts"], warranty: ["10 years or more"] })
})

test("no PTFE or no PFOA alone is never shown as no PFAS", () => {
  const says = (free_of, name = "Pan") => valuesRecord({ id: "1", name, shops: [], certifications: [], productCertifications: [], images: [], details: { free_of } }).s || []
  assert.deepEqual(says(["PFOA", "PTFE"]), ["PTFE-free"])
  assert.deepEqual(says(["PFOA"]), [])
  assert.deepEqual(says(["PFAS"]), ["PFAS-free"])
  assert.deepEqual(says(undefined, "PTFE, PFOA Free Pan"), ["PTFE-free"])
})

test("cloth counts as made of one thing only when the listing says so", () => {
  const made = (name, details, category = "Clothing") => {
    const { o, ox, t } = valuesRecord({ id: "1", name, category, type: "Sale", shops: [], certifications: [], productCertifications: [], images: [], details })
    return [o, ox, t]
  }
  assert.deepEqual(made("Cotton Shirt", { material: ["cotton"] }), [["cotton"], 0, undefined])
  assert.deepEqual(made("Shirt", { material: ["cotton"], materials: "100% GOTS certified organic cotton" }), [["cotton"], 1, undefined])
  assert.deepEqual(made("All-Cotton Shirt", { material: ["cotton"] }), [["cotton"], 1, undefined])
  assert.deepEqual(made("Brief with 100% cotton gusset", { material: ["cotton"] }), [["cotton"], 0, undefined])
  assert.deepEqual(made("100% Cotton Brief", { material: ["cotton", "nylon"] }), [["cotton", "nylon"], 1, undefined])
  assert.deepEqual(made("Skillet", { material: ["cast iron"] }, "Kitchen and dining"), [["cast iron"], undefined, undefined])
  assert.deepEqual(made("Cutting Board", { material: ["bamboo"] }, "Kitchen and dining"), [["bamboo"], undefined, undefined])
})

test("leather in a shoe's name counts as its material, and vegan leather doesn't", () => {
  const made = (name, claims = [], category = "Shoes") =>
    valuesRecord({ id: "1", name, category, shops: [], certifications: [], productCertifications: [], images: [], details: { claims } })
  assert.deepEqual(made("Combat Boots Black CXL").o, ["leather"])
  assert.deepEqual(made("Deerskin Boot", ["vegan"]).o, undefined)
  assert.deepEqual(made("Vegan Leather Boot").o, undefined)
  assert.deepEqual(made("Leather Care Kit").o, undefined)
})

test("a name that speaks of another fiber or a blend keeps an item out of \"only cotton\"", () => {
  const ox = (name, percentages = ["100% Cotton"]) =>
    valuesRecord({ id: "1", name, category: "Clothing", shops: [], certifications: [], productCertifications: [], images: [], details: { material_percentages: percentages } }).ox
  for (const name of ["Poly Cotton Tank", "Stretch Jeans", "Wool Cap", "Cotton-Blend Tee", "Tri-Blend Tee"]) assert.equal(ox(name), 0, name)
  for (const name of ["Peanut Blend Tee", "Tee - Linen", "Cotton Tee", "Cotton Candy Tee", "Wool-Like Cap", "Vegan Wool Coat", "Soft & Stretchy Tee", "Polynesian Shirt"]) assert.equal(ox(name), 1, name)
  assert.equal(ox("Wool Cap", ["100% Merino Wool"]), 1)
  assert.equal(ox("Stretch Jeans", ["98% Cotton", "2% Elastane"]), 1)
})

test("lining and trim count towards what an item is made of, and sewing thread doesn't", () => {
  const made = (other_part_materials, material = ["cotton"]) => {
    const { o, ox, sy } = valuesRecord({ id: "1", name: "Tee", shops: [], certifications: [], productCertifications: [], images: [], details: { material_percentages: ["100% Cotton"], material, other_part_materials } })
    return [o, ox, sy]
  }
  assert.deepEqual(made([{ part: "thread", percentages: ["100% Polyester"] }]), [["cotton"], 1, undefined])
  assert.deepEqual(made([{ part: "trim", percentages: ["90% Nylon", "10% Spandex"] }], ["cotton", "nylon", "elastane"]), [["cotton", "elastane", "nylon"], 1, true])
  assert.deepEqual(made([{ part: "other color", percentages: ["50% Cotton", "50% Poly"] }]), [["cotton", "polyester"], 1, true])
  assert.deepEqual(made([{ part: "lining", percentages: ["100% Mystery"] }]), [["cotton"], 0, undefined])
  assert.deepEqual(made(undefined, ["cotton", "leather"]), [["cotton", "leather"], 1, undefined])
})

test("other colors of an item count in its colors and prices, and the page's own one is marked", () => {
  const item = (versions, details = {}) => {
    const { products: [p] } = build({
      products: [{ product_uid: "a.com:1", brand: "A", name: "Tee", price: 20, currency: "USD", source_url: "https://a.com/1", image_urls: [], versions }],
      details: Object.entries(details).map(([field, value]) => ({ product_uid: "a.com:1", field, value })), certifications: [],
    })
    return { p, r: valuesRecord(p) }
  }
  const many = ["Black", "White", "Navy", "Olive", "Red", "Pink", "Yellow", "Grey", "Purple"]
  const { p, r } = item(many.map((name, i) => ({ name, product_uid: `a.com:${i}`, source_url: `https://a.com/${i}`, ...(i === 2 ? { price: 25 } : {}) })))
  assert.equal(p.details.version_kind, "Color")
  assert.deepEqual(p.details.versions[1], { name: "White", source_url: "https://a.com/1", own: true })
  assert.doesNotMatch(JSON.stringify(p.details), /product_uid/)
  assert.equal(r.k.length, 8)
  assert.equal(r.kx.length, 1)
  assert.deepEqual([r.p, r.pm], [20, 25])
  const cushion = item([{ name: "Light Cushion", source_url: "https://a.com/1" }, { name: "Full Cushion", source_url: "https://a.com/2" }], { material: ["cotton"], material_percentages: ["50% cotton", "20% nylon"] })
  assert.equal(cushion.p.details.version_kind, "Style")
  assert.deepEqual([cushion.r.o, cushion.r.ox], [["cotton", "nylon"], 0])
  assert.equal(item([{ name: "Black" }]).p.details.versions, undefined)
})

test("a price of 0 and a missing maker are shown as unknown", () => {
  const { products: [p] } = build({
    products: [{ product_uid: "example.com:9", brand: "Shop", maker: null, sold_for_other_maker: true, name: "Lid", price: 0, image_urls: [] }],
    details: [], certifications: [],
  })
  assert.equal(p.price, null)
  assert.equal(p.brand, null)
  assert.equal(p.soldBy, "Shop")
})

test("reads category details from collected fields first, then the name", () => {
  const read = (category, name, details = {}) => facets({ category, name, details })
  assert.deepEqual(read("Clothing", "Tee", { size: ["S", "xxl", "90 Count"] }).clothing_size, ["S", "2XL"])
  assert.deepEqual(read("Hair", "Rosemary Shampoo for Curly Hair - 2 Pack, 12 oz"), {
    pack_count: ["2 to 3"], scent: ["Mint and eucalyptus"], hair_type: ["Curly or coily"], size_group: ["Regular, up to 12 oz"],
  })
  assert.deepEqual(read("Vitamins and wellness", "Zinc Gummies - 90 Count").piece_count, ["61 to 120"])
  assert.deepEqual(read("Mouth care", "Mint Toothpaste - Fluoride-Free").fluoride, ["No fluoride"])
  assert.deepEqual(read("Furniture", "Oak Desk", { room: ["Office"], width: { inches: 24.5, original: "62 cm" } }), { room: ["Office"], width: 24.5 })
  assert.deepEqual(read("Laundry and cleaning", "Dry Skin Soap"), {})
  assert.equal(category("Dining Table", ""), "Furniture")
  assert.equal(category("Furniture Cleaners & Polish", ""), "Other")
})

test("lists where to buy, never Sustaimarket", () => {
  assert.deepEqual(get(uid).shops, [{ seller: "Example", seller_type: "brand", url: "https://example.com/a" }])
  assert.deepEqual(get("sustaimarket.com:2").shops, [])
  const built = build({
    origin: "test", certifications: [], products: [{ product_uid: "a.com:1", source: "a.com", brand: "A", name: "Soap", source_url: "https://a.com/1" }],
    details: [{ product_uid: "a.com:1", field: "where_to_buy", value: [
      { seller: "Amazon", seller_type: "amazon", url: "https://www.amazon.com/dp/1" },
      { seller: "Sustaimarket", seller_type: "retailer", url: "https://sustaimarket.com/x" },
      { seller: "Odd", seller_type: "retailer", url: "javascript:alert(1)" },
    ] }],
  })
  assert.deepEqual(built.products[0].shops.map((s) => s.seller), ["Amazon"])
})

test("new brands use the brand's own launch date", () => {
  assert.equal(valuesRecord({ ...get(uid), details: { brand_launched: "2025-07" } }).y, 2025.5)
  assert.equal(valuesRecord(get(uid)).y, undefined)
})

test("a close product name is only a possible match", () => {
  const product = (id, name) => ({ product_uid: `b.com:${id}`, source: "b.com", brand: "B", name, source_url: `https://b.com/${id}` })
  const built = build({
    origin: "test", details: [], products: [product(1, "Bathroom Cleaner Starter Set"), product(2, "Bathroom Cleaner Tablet Refills")],
    certifications: [{ site: "b.com", certification: "EPA Safer Choice", certifier: "EPA", scope: "named product only", certified_product: "Bathroom Cleaner Starter Set" }],
  })
  const [set, refills] = ["Starter Set", "Tablet Refills"].map((end) => built.products.find((p) => p.name.endsWith(end)))
  assert.equal(set.productCertifications.length, 1)
  assert.deepEqual(set.possibleMatches, [])
  assert.deepEqual(refills.productCertifications, [])
  assert.equal(refills.possibleMatches[0].close_name, true)
  assert.equal(valuesRecord(refills).e, undefined)
})

test("reads shoe parts, kinds and size charts, and leaves laces and care out of the shoe filters", () => {
  const shoe = (details, name = "Shoe") => valuesRecord({ id: "1", name, category: "Shoes", currency: "USD", shops: [], certifications: [], productCertifications: [], images: [], details })
  const parts = [{ part: "upper", materials: ["canvas"] }, { part: "lining", materials: ["shearling or sheepskin"] }, { part: "laces", materials: ["cotton"] }]
  assert.deepEqual(shoe({ material: ["canvas", "cotton"], shoe_materials: parts }).o, ["canvas", "leather"])
  assert.deepEqual(shoe({ material: ["cotton"], shoe_materials: [parts[2]] }, "Flat Laces").o, ["cotton"])
  assert.equal(shoe({ material_percentages: ["100% Cotton"], shoe_materials: [{ part: "sole", materials: ["rubber"] }] }).ox, 0)
  assert.deepEqual(shoe({ shoe_type: ["boots"], shoe_size: ["7"], shoe_size_scale: "US men's" }).f, { shoe_type: ["Boots"], shoe_size: ["Men’s US 7"] })
  assert.deepEqual(shoe({ shoe_size: ["7"], shoe_size_scale: "US unisex", gender_or_audience: ["women"] }).f.shoe_size, ["US 7"])
  assert.equal(shoe({ shoe_type: ["insoles and parts"], shoe_size: ["7"], shoe_width: ["Wide"] }, "Insoles").f, undefined)
  assert.equal(shoe({ sizes_available: ["7"] }, "Leather Shoelaces").f, undefined)
  assert.deepEqual(shoe({ shoe_type: ["insoles and parts"], sizes_available: ["7"] }, "Nudu Heel Strap Sandal - Lady Bug").f, { shoe_type: ["Sandals"], shoe_size: ["US 7"] })
  assert.deepEqual(shoe({}, "Cowhide Moccasins - Tan").f, { shoe_type: ["Moccasins"] })
  assert.deepEqual(["M", "W", "D (standard)", "D (wide)", "C (narrow)", "EE (Wide)", "Double wide"].map((w) => shoe({ shoe_width: [w] }).f.shoe_width[0]), ["Medium", "Wide", "D (men’s medium)", "D (women’s wide)", "C", "EE (men’s wide)", "Double wide"])
})

test("a lining without percentages keeps an item out of \"only cotton\"", () => {
  const ox = (percentages, details = { material_percentages: ["100% Cotton"] }, name = "Jacket") =>
    valuesRecord({ id: "1", name, category: "Clothing", shops: [], certifications: [], productCertifications: [], images: [], details: { ...details, other_part_materials: percentages && [{ part: "lining", percentages }] } }).ox
  const words = { material: ["cotton"], materials: "100% cotton" }
  for (const lining of [["fleece"], ["flannel"], ["cotton"], ["60% Cotton"], ["100% cotton", "fleece"]]) for (const d of [undefined, words]) assert.equal(ox(lining, d), 0, lining[0])
  for (const d of [undefined, words]) assert.equal(ox(["100% cotton"], d), 1)
  assert.equal(ox(undefined, undefined, "Flannel-Lined Jean"), 0)
  assert.equal(ox(undefined, undefined, "Unlined Jacket"), 1)
})

test("a shoe with no stated upper is marked, because it could be leather", () => {
  const nu = (name, details, category = "Shoes") => valuesRecord({ id: "1", name, category, shops: [], certifications: [], productCertifications: [], images: [], details }).nu
  const sole = [{ part: "sole", materials: ["rubber"] }]
  assert.equal(nu("Casco Derby", { material: ["rubber"], shoe_materials: sole, material_percentages: ["100% natural rubber"] }), 1)
  assert.equal(nu("Zephyr / Oxford", { material: ["wood"] }), 1)
  assert.equal(nu("Midnight Moc Toe", { material_percentages: ["100% Cotton"] }), 1)
  assert.equal(nu("Penny", { material: ["leather"], shoe_materials: sole }), undefined)
  assert.equal(nu("Court Sneaker", { material: ["knit"], shoe_materials: [{ part: "upper", materials: ["knit"] }] }), undefined)
  assert.equal(nu("Booties", { material: ["wool"], materials: "Wool" }), undefined)
  assert.equal(nu("Deck Shoe", { material: ["canvas"], materials: "Canvas upper and rubber sole.\nSpot clean only." }), undefined)
  assert.equal(nu("Chunky Loafers", { material: ["rubber"], claims: ["vegan"] }), undefined)
  assert.equal(nu("Merino Moccasin", { material: ["wool"] }), undefined)
  assert.equal(nu("Oval athletic laces", { material: ["cotton"] }), undefined)
  assert.equal(nu("Tee", { material: ["cotton"] }, "Clothing"), undefined)
})

test("home products get their kind and category from the name first", () => {
  const at = (name, type = "", from = "Home and garden", details) => [homeCategory(from, name, type, details), homeKind(name, type)?.kind]
  assert.deepEqual(at("Farmhouse Coffee Table | Dark Oak | Pond"), ["Furniture", "Coffee and side tables"])
  assert.deepEqual(at("CH24 | Wishbone Chair", "", "Furniture"), ["Furniture", "Dining and side chairs"])
  assert.deepEqual(at("Eiffel Floor Lamp | Cream | Single 1000"), ["Lighting", "Floor lamps"])
  assert.deepEqual(at("Merus", "Lighting"), ["Lighting", undefined])
  assert.deepEqual(at("Colorado - Merlot & Melissa", "Braided Rug"), ["Rugs", "Rugs"])
  assert.deepEqual(at("Gingerbread | Soy Wax Melt"), ["Fragrance and candles", "Wax melts"])
  assert.deepEqual(at("Helix Dawn", "Furniture > Beds & Accessories > Mattresses", "Furniture"), ["Bedding and mattresses", "Mattresses"])
  assert.deepEqual(at("Organic Sateen Duvet Cover in Sand"), ["Bedding and mattresses", "Duvet covers"])
  assert.equal(at("Bourbon & Honey Candle", "", "Food and drink")[0], "Fragrance and candles")
  assert.equal(at("Large Cookie Sheet", "Bakeware", "Kitchen and dining")[0], "Kitchen and dining")
  assert.equal(at("Fabric Softener Sheets", "", "Laundry and cleaning")[0], "Laundry and cleaning")
  assert.equal(at("Seashell Autumn Quilt Phone Case", "Phone Case", "Phones and tech")[0], "Phones and tech")
  assert.equal(at("Kids Dining Chair", "", "Baby and kids")[0], "Baby and kids")
})

test("bed and rug sizes from different shops read the same way", () => {
  for (const s of ["Cal King", "California king", "Cal. King with Frost Cooling Cover", "CalKing", "CA King", "Cal-King"]) assert.deepEqual(bedSizes([s]), ["California king"], s)
  for (const s of ["XL Twin", "TXL", "TwinXL", "Twin XL (60\"x96\")"]) assert.deepEqual(bedSizes([s]), ["Twin XL"], s)
  assert.deepEqual(bedSizes(["King / Cal King"]).sort(), ["California king", "King"])
  assert.deepEqual(bedSizes(["Full/Queen (96\"x96\")"]).sort(), ["Full", "Queen"])
  assert.deepEqual(bedSizes(["Eastern King", "Split King (order 2 to make a set)", "Body Pillow - Queen"]), ["King", "Split king"])
  const sizes = { "5' x 8'": "About 5 x 8 ft", "5'3\" x 7'6\"": "About 5 x 8 ft", "160x230 cm": "About 5 x 8 ft", "200x300 cm": "About 6 x 9 ft", "8' x 10'": "About 8 x 10 ft", "Oval 9' x 12'": "About 9 x 12 ft", "6 x 9'": "About 6 x 9 ft", "24\" x 36\"": "Smaller than 3 x 5 ft", "2'6\" x 8' Runner": "Runner", "8' Round": "Round or square, 7 to 8 ft", "12\" x 12\" x 7.5\"": null, Custom: null }
  for (const [s, size] of Object.entries(sizes)) assert.equal(rugSize(s), size, s)
})

test("reads furniture, bedding and candle details", () => {
  const read = (category, details, name = "Thing") => valuesRecord({ id: "1", name, category, shops: [], certifications: [], productCertifications: [], images: [], details })
  assert.deepEqual(read("Furniture", { wood_type: ["white oak", "cherry"], finish: ["Formaldehyde Free Natural", "100-Black"], dimensions: 'Overall: 66.1"W x 19"D x 49"H' }).f,
    { wood_type: ["Oak", "White oak", "Cherry"], finish: ["Natural wood", "Black"], width: 66.1, depth: 19, height: 49 })
  assert.deepEqual(read("Furniture", { other_part_materials: [{ part: "fabric", percentages: ["95% wool", "5% nylon"] }], part_materials: [{ part: "frame", materials: ["hardwood"] }] }).f.upholstery, ["Wool"])
  assert.deepEqual(read("Bedding and mattresses", { firmness: ["Internal Split, Plush/Med", "Luxury Firm", "Extra Firm"] }).f.firmness.sort(), ["Extra firm", "Medium", "Medium firm", "Soft"])
  assert.equal(read("Bedding and mattresses", { sizes_available: ["King", "Queen"] }, "Latex Pillow").f, undefined)
  const cotton = { material: ["cotton"], material_percentages: ["100% Cotton"] }
  assert.equal(read("Bedding and mattresses", cotton, "Percale Sheet Set").ox, 1)
  assert.equal(read("Bedding and mattresses", cotton, "Zenhaven Mattress").ox, 0)
  assert.equal(read("Bedding and mattresses", { ...cotton, fill: ["natural latex"] }, "Sleep Pillow").ox, 0)
  assert.equal(read("Bedding and mattresses", { ...cotton, other_part_materials: [{ part: "filling", percentages: ["100% Certified Organic Cotton"] }] }, "Mattress Topper").ox, 1)
  assert.equal(read("Clothing", cotton, "Stand In Hoodie").ox, 1)
  assert.equal(read("Baby and kids", cotton, "Hill Topper Sock").ox, 1)
  assert.equal(read("Bags and wallets", { material: ["wool", "leather"], material_percentages: ["100% wool"], other_part_materials: [{ part: "panels", percentages: ["100% leather"] }], part_materials: [{ part: "back", materials: ["leather"] }] }).ox, 1)
  assert.equal(read("Fragrance and candles", cotton, "Massage Candle").o, undefined)
  assert.deepEqual(read("Fragrance and candles", { material: ["beeswax", "cotton"], wick: ["cotton"], wax_type: ["beeswax"] }, "Candle").o, ["beeswax"])
})

const supplement = (details, name = "Thing", category = "Vitamins and wellness", type = "") => valuesRecord({ id: "1", name, type, category, shops: [], certifications: [], productCertifications: [], images: [], details })
test("a brand's own testing claim never counts as a certifier's record", () => {
  const e = (...marks) => supplement({ testing_mark_claimed: marks }).e
  for (const marks of [["NSF Certified for Sport®"], ["USP Verified"], ["NSF Certified"], ["third-party tested"], ["Clean Label Project Certified"]]) assert.ok(!e(...marks).includes("nsfsport"), marks[0])
  assert.deepEqual(e("Keep your standards high: NSF Certified for Sport®"), ["testsport", "testlabel"])
  assert.deepEqual(e("NSF Contents Certified"), ["testlabel"])
  assert.deepEqual(e("NSF Certified: Melatonin may cause drowsiness"), ["testsay"])
  assert.deepEqual(e("3rd Party Tested for purity"), ["testsay"])
  // Store banners, links to other goods, factories and clinics say nothing about this product.
  for (const s of ["CHRISTMAS Up to 70% off: NSF Certified for Sport® Free shipping $99+", "Shop NSF Certified for Sport®Learn More", "See all NSF certified supplements", "Made in an NSF GMP certified facility", "Third-Party Verified Clinic", "Rated the #1 Mushroom brand by ConsumerLab"]) assert.equal(e(s), undefined, s)
  assert.deepEqual(testClaims(["NSF Certified: Melatonin may cause drowsiness", "NSF Certified: Do not take when driving"]), ["NSF Certified"])
  const GOAL = new Function(fs.readFileSync(new URL("./public/rules.js", import.meta.url), "utf8") + "; return GOAL")()
  const audited = Object.values(GOAL).filter((g) => g.of.includes("nsfsport"))
  assert.ok(audited.length && audited.every((g) => !g.of.some((k) => /^test/.test(k))))
})

test("reads supplement servings, purpose, kind and what is left out", () => {
  const r = supplement({ serving_size: "2 Capsules", unit_count: [{ count: 120, original: "120 Capsules" }], dietary: ["dairy-free", "soy-free", "keto"], allergens: "Contains Soy" }, "Sleep Support Magnesium")
  assert.deepEqual(r.f.serving_count, ["31 to 60"])
  assert.deepEqual(r.f.piece_count, ["61 to 120"])
  assert.deepEqual(r.f.form, ["Capsules"])
  assert.deepEqual(r.f.health_goal, ["Sleep"])
  assert.deepEqual(r.f.dietary, ["Keto"])
  assert.equal(r.t, "Minerals")
  assert.ok(r.s.includes("dairy-free") && !r.s.includes("soy-free"))
  assert.deepEqual(supplement({ dietary: ["vegan", "dairy-free"] }, "Grass-Fed Whey Protein").s, undefined)
  assert.ok(supplement({ dietary: ["vegan"], allergens: "milk, eggs, peanuts, tree nuts, soy, wheat" }, "Pea Protein").s.includes("vegan"))
  assert.equal(supplement({ serving_count: 30 }, "Greens - 90 Capsules").f.serving_count[0], "21 to 30")
  assert.equal(supplement({ health_goal: ["Suitable For_Pregnancy"] }, "Zinc").f?.health_goal, undefined)
  assert.equal(grouped(["supplements", "baby_kids"], "Other", "Kids Multivitamin Gummies"), "Vitamins and wellness")
  assert.equal(grouped(["pets", "supplements"], "Pets", "Horse Chestnut Extract"), "Vitamins and wellness")
  assert.equal(grouped(["pets", "supplements"], "Pets", "Hip Chews for Dogs"), "Pets")
  assert.equal(grouped(["supplements", "baby_kids"], "Baby and kids", "Johnson's Baby Creamy Oil - Vitamin E"), "Baby and kids")
  assert.equal(grouped(["supplements", "food"], "Other", "Protein Bar (12 Pack)"), "Food and drink")
})

test("fixes made after an export are applied, and removed products are left out", () => {
  const out = applyFixes(
    { products: [{ product_uid: "a" }, { product_uid: "b" }], details: [{ product_uid: "a", field: "material", value: ["x"] }, { product_uid: "a", field: "size", value: "S" }, { product_uid: "b", field: "size", value: "M" }] },
    [{ action: "set", product_uid: "a", field: "material", value: ["y"] }, { action: "remove", product_uid: "a", field: "size" }, { action: "set", product_uid: "a", field: "maker", value: "Z" }],
    new Set(["b"]),
  )
  assert.deepEqual(out.products, [{ product_uid: "a", maker: "Z" }])
  assert.deepEqual(out.details.map((d) => [d.field, d.value]), [["material", ["y"]]])
})

test("odd home items land where they belong", () => {
  assert.equal(grouped(["home"], "Home and garden", "Half-Sheet Baking Parchment Paper"), "Kitchen and dining")
  assert.equal(grouped(["home"], "Home and garden", "Navitas Naturals Nori Sheets"), "Food and drink")
  assert.equal(grouped(["furniture"], "Furniture", "The Vermont Farm Table Cookbook"), "Books and paper")
  assert.equal(grouped(["furniture"], "Furniture", "Vintage Atomic Age Perpetual Desk Calendar"), "Books and paper")
  assert.equal(homeCategory("Furniture", "Linen Table Set: Tablecloth and Napkins", ""), "Kitchen and dining")
  assert.equal(homeCategory("Furniture", "Down Bed Insert Bundle", ""), "Bedding and mattresses")
  assert.deepEqual(bedSizes(["Alaskan King", "King"]), ["Alaskan king", "King"])
  const cotton = { material: ["cotton"], material_percentages: ["100% Organic Cotton"] }
  assert.equal(supplement(cotton, "Organic Cotton Waterproof Pillow Protectors", "Bedding and mattresses").ox, 0)
  assert.equal(supplement({ ...cotton, material_percentages: ["100% Leather"], material: ["cotton"] }, "Canvas Sneaker", "Shoes").o.includes("leather"), true)
})

test("supplements use the collected kinds, goals and testing programs, and read the name when there are none", () => {
  assert.equal(supplementKind("Night Blend", "", ["Mineral"]), "Minerals")
  assert.deepEqual(supplementKind("Glow", "", ["Collagen", "Vitamin"]), ["Collagen", "Vitamins"])
  assert.equal(supplementKind("Prenatal Gummies", "", []), "Multivitamins")
  assert.equal(supplementKind("Prenatal DHA"), "Omega-3 and fish oil")
  assert.deepEqual(healthGoals("Sleep Gummies", "", ["Mood", "Women's health"]), ["Mood", "Women’s health"])
  assert.deepEqual(healthGoals("Joint Relief", "", ["supports bones"]), ["Bones", "Joints"])
  // A program that only a mark names comes from the whole shop. The plain third-party claim stays.
  const marks = ["NSF Certified for Sport", "Third-party tested"]
  assert.deepEqual(testClaims(marks, []), ["Third-party tested"])
  assert.deepEqual(testClaims(["Third-party tested"], ["Informed Sport"]), ["Informed Sport", "Third-party tested"])
  assert.deepEqual(testClaims([], ["ConsumerLab"]), [])
  assert.deepEqual(testEvidence(testClaims(marks, ["NSF Certified for Sport"])), ["testsport", "testlabel"])
  assert.deepEqual(testClaims(marks), marks)
})

test("a supplement sold by its maker and by another shop is one card", () => {
  let n = 0
  const item = (name, brand, from, details = {}) => ({ id: `s${n++}`, uid: `${from === "Sustaimarket" ? from : brand}:${n}`, name, brand, from, category: "Vitamins and wellness", details, shops: [{ seller: from === "Sustaimarket" ? "Amazon" : brand }] })
  const own = (name, details) => item(name, "MRO MaryRuth, LLC", "Brand sites", details)
  const other = (name) => item(name, "MaryRuth Organics", "Sustaimarket")
  const left = (...l) => mergeRepeats(l)
  const [main, ...rest] = left(other("MaryRuth Organics Kids Magnesium Gummies - Supports Calm, Vegan - 60 Count"), own("Kids Magnesium Gummies"))
  assert.equal(rest.length, 0)
  assert.equal(main.brand, "MRO MaryRuth, LLC")
  assert.deepEqual(main.shops.map((s) => s.seller), ["MRO MaryRuth, LLC", "Amazon"])
  for (const [a, b] of [
    ["Magnesium Gummies", "Kids Magnesium Gummies - 60 Count"],
    ["Omega 3-6-7-9 Gummies", "Vegan Omega-3 Gummies - 60 Count"],
    ["Melatonin 5mg", "Melatonin - 10 mg, 60 Count"],
    ["Iron Capsules", "Iron - Liquid Drops"],
  ])
    assert.equal(left(own(a), other(b)).length, 2, a)
  // In one shop the barcode must be the same too.
  assert.equal(left(own("ReMag® for Partners", { barcode: "0850001234567" }), own("ReMag®", { barcode: "0850001234567" }))[0].name, "ReMag®")
  assert.equal(left(own("ReMag® for Partners", { barcode: "0850001234567" }), own("ReMag®", { barcode: "0850001234599" })).length, 2)
  assert.equal(left(own("Women’s Omega-3", { barcode: "0850001234567" }), own("Men’s Omega-3", { barcode: "0850001234567" })).length, 2)
})

test("outside supplements a repeat needs the same scent, color, audience and barcode", () => {
  let n = 0
  const item = (from, name, details = {}, soldBy = null) => ({ id: `r${n++}`, uid: `${from}:${n}`, name, brand: "Dr Organic", soldBy, from: from === "S" ? "Sustaimarket" : "Brand sites", category: "Bath and body", details, shops: [{ seller: soldBy || from }] })
  const left = (...l) => mergeRepeats(l).length
  // The maker's own listing stays, also when a shop's comes first.
  const [main, ...rest] = mergeRepeats([item("shop.com", "Aloe Vera Gel", { barcode: "5060176672611" }, "The Shop"), item("dr.com", "Aloe Vera Gel"), item("S", "Dr Organic Aloe Vera Gel - Soothing, Vegan - 6.8oz")])
  assert.equal(rest.length, 0)
  assert.deepEqual(main.shops.map((s) => s.seller), ["dr.com", "The Shop", "S"])
  assert.equal(left(item("dr.com", "Wash", { scent: ["Rose"] }), item("S", "Dr Organic Wash - 8oz", { scent: ["Mint"] })), 2)
  assert.equal(left(item("dr.com", "Wash"), item("S", "Dr Organic Wash - 8oz", { scent: ["Mint"] })), 2)
  assert.equal(left(item("dr.com", "Wash", { barcode: "5060176672611" }), item("b.com", "Wash", { barcode: "5060176672628" }, "B")), 2)
  assert.equal(left(item("dr.com", "Wash 100ml"), item("b.com", "Wash 500ml", {}, "B")), 2)
  assert.equal(left(item("dr.com", "Socks", { gender_or_audience: ["men"] }), item("b.com", "Socks", { gender_or_audience: ["women"] }, "B")), 2)
  assert.equal(left(item("dr.com", "Wash"), item("dr.com", "Wash")), 2)
  assert.equal(left({ ...item("dr.com", "Aloe Gel"), brand: "Dr Bronner’s" }, item("b.com", "Aloe Gel", {}, "B")), 2)
})

test("eyewear and sports gear leave the groups they were in, and nothing else does", () => {
  assert.equal(ownCategory("Other", "Micaela", "optical"), "Eyewear")
  assert.equal(ownCategory("Clothing", "Eve Sunglasses", "Sunglasses"), "Eyewear")
  assert.equal(ownCategory("Bath and body", "Zonnebrandcrème SPF50 100ml", "Sun"), "Bath and body")
  assert.equal(ownCategory("Other", "Rio Match Futsal Ball", "Futsal Balls"), "Sports and outdoors")
  assert.equal(ownCategory("Home and garden", "Upcycled Yoga Mat", "Best Seller"), "Sports and outdoors")
  assert.equal(ownCategory("Home and garden", "Fall Football Towel", null), "Home and garden")
  assert.equal(ownCategory("Kitchen and dining", "Sports Water Bottle", "Water Bottles"), "Kitchen and dining")
  assert.equal(homeCategory("Furniture", "Fabric Raised Garden Bed (3 cubic ft)", ""), "Home and garden")
  const other = build({ origin: "t", details: [], certifications: [], products: [{ product_uid: "a:1", brand: "M", name: "Micaela", product_type: "optical" }] }).products[0]
  assert.equal(other.category, "Eyewear")
})

test("toys, puzzles, pets and paper goods get a kind", () => {
  const kind = (c, n, t) => kindOf(c, n, t)
  assert.equal(kind("Games and puzzles", "A Pile of Kittens 500", "Jigsaw puzzle"), "Jigsaw puzzles")
  assert.equal(kind("Baby and kids", "Lyme Regis 1000 Piece Jigsaw Puzzle", "1000 Piece Jigsaw Puzzle"), "Puzzles")
  assert.equal(kind("Pets", "Winnie Lou Dog Treats - Organic Peanut Butter", "Dog Treat"), "Treats")
  assert.equal(kind("Pets", "DOG Poncho - Blush", ""), "Coats and sweaters")
  assert.equal(kind("Books and paper", "Birthday Card", "Greeting Card"), "Cards and envelopes")
  assert.equal(kind("Clothing", "Tee", ""), null)
})

test("ages, pieces and the longest side are read only when stated", () => {
  assert.equal(fromAge("Ages 3+"), 3)
  assert.equal(fromAge("36+ months"), 3)
  assert.equal(fromAge("Lovely for all"), null)
  assert.equal(longestSide("10” x 7.5” x 2.5”"), 10)
  assert.equal(longestSide("A roomy tote"), null)
})

test("grown-up puzzles and games have their own category, and children's puzzles stay with the toys", () => {
  assert.equal(grouped(["games"], "Pets", "A Pile of Kittens 500", "Jigsaw puzzle"), "Games and puzzles")
  assert.equal(ownCategory("Baby and kids", "Lyme Regis 1000 Piece Jigsaw Puzzle", ""), "Games and puzzles")
  assert.equal(ownCategory("Baby and kids", "United States Map 90 Piece Jigsaw Puzzle", ""), "Baby and kids")
  assert.equal(ownCategory("Baby and kids", "500 Piece Children's Jigsaw Puzzle", ""), "Baby and kids")
  assert.equal(ownCategory("Baby and kids", "Herd Mentality", "Board Games"), "Games and puzzles")
  assert.equal(ownCategory("Baby and kids", "First Orchard", "Board Games", { recommended_age: "2+ years" }), "Baby and kids")
  const f = facets({ category: "Games and puzzles", name: "Blue Forest", type: "Puzzle", details: { piece_count: 501, recommended_age: "7+ years" } })
  assert.deepEqual([f.puzzle_pieces, f.toy_age], [["501 to 999"], ["From 6 or 7 years"]])
})

test("yoga gear, tools and climbing gear without a group are sorted by name", () => {
  assert.equal(ownCategory("Other", "Cork Yoga Wheel Set", "Props"), "Sports and outdoors")
  assert.equal(ownCategory("Other", "Small Splitting Axe", "AXE"), "Home and garden")
  assert.equal(ownCategory("Other", "8\" Bamboo Paddle Skewers", ""), "Other")
  assert.equal(ownCategory("Other", "Alpha SL Harness", "Climbing Gear"), "Sports and outdoors")
  assert.equal(ownCategory("Bags and wallets", "Alpha FL 30 Backpack", "Climbing Gear"), "Bags and wallets")
  assert.equal(ownCategory("Jewelry", "Enamel Soccer Ball Charm", ""), "Jewelry")
})

test("pet sizes with measurements, gold fill and ring sizes are read", () => {
  const f = (category, details, name = "X") => facets({ category, name, type: "", details })
  assert.deepEqual(f("Pets", { sizes_available: ["XS - 8-11”", "M - 14-19”"] }).pet_size, ["XS", "Medium"])
  assert.deepEqual(f("Pets", { size: ["5 Feet"] }).pet_size, undefined)
  assert.deepEqual(f("Pets", { size: ["5 Feet", "6 Foot (183cm)"] }, "Cherries Dog Lead").leash_length, ["5 ft", "6 ft"])
  const ring = f("Jewelry", { metal: ["14kt Gold Fill"], stone: ["mother of pearl"], ring_size: ["US 7", "7"] })
  assert.deepEqual([ring.metal, ring.stone, ring.ring_size], [["Gold filled"], ["Mother of pearl"], ["7"]])
})
