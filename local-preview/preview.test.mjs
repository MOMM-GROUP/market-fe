import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import { build, category } from "./data.mjs"
import { createServer } from "./server.mjs"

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
    { site: "example.com", certification: "EPA Safer Choice", certifier: "EPA", scope: "named product only" },
  ],
  nameMatches: [
    { site: "sustaimarket.com", brand: "Other", certification: "B Corp", certifier: "B Lab", scope: "company" },
    { site: "sustaimarket.com", brand: "Other", certification: "EPA Safer Choice", certifier: "EPA", scope: "named product only" },
  ],
})

const get = (productUid) => store.products.find((p) => p.uid === productUid)

test("joins details and brand certifications, and drops unlisted fields", () => {
  const p = get(uid)
  assert.deepEqual(p.details, { claims: ["vegan", "organic"], made_in: "Canada" })
  assert.deepEqual(p.certifications.map((c) => c.certification), ["B Corp"])
  assert.equal(p.brand, "Example")
})

test("serves only this computer, read only", async () => {
  const server = createServer(store, 0)
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const { port } = server.address()
  const ask = (path, host = "localhost:0", method = "GET") =>
    new Promise((ok) =>
      http.request({ port, host: "127.0.0.1", path, method, headers: { host } }, (res) => {
        let body = ""
        res.on("data", (d) => (body += d)).on("end", () => ok({ status: res.statusCode, body }))
      }).end(),
    )
  assert.equal((await ask("/api/meta", "evil.example")).status, 403)
  assert.equal((await ask("/api/meta", "localhost:0", "POST")).status, 405)
  assert.equal((await ask("/photo/..%2F..%2Fsecret")).status, 404)
  const found = JSON.parse((await ask("/api/products?q=rose+vegan&cert=Certified+B+Corp")).body)
  assert.deepEqual(found.items.map((i) => i.name), ["Rose Soap"])
  server.close()
})

test("puts products in the narrowest matching category", () => {
  const cases = {
    "Dog Shampoo": "Pets", "Baby Lotion": "Baby and kids", "Beard Oil": "Shaving and beard", "Essential Oil": "Fragrance and candles",
    "Hair Mask": "Hair", "Body Lotion": "Bath and body", "Face Serum": "Face", "Children's Dental Care": "Baby and kids",
    "Menstrual Cup": "Period and intimate care", "Laundry Detergent Sheets": "Laundry and cleaning", "Floor Cleaner": "Laundry and cleaning",
    "Bed Sheet Set": "Home and garden", "Water Bottle": "Kitchen and dining", "Lip Balm": "Face", "Mascara": "Makeup",
  }
  for (const [type, want] of Object.entries(cases)) assert.equal(category(type, ""), want, type)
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
