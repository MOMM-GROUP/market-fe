import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"
import { columns, publicCatalog, write } from "./build-catalog.mjs"

const product = (uid, more) => ({ product_uid: uid, source: uid.split(":")[0], brand: "Acme", name: "Soap", source_url: `https://${uid.split(":")[0]}/soap`, price: 5, currency: "USD", ...more })
const raw = {
  origin: "test",
  products: [
    product("acme.com:1", { show_on_site: true, image_urls: ["https://acme.com/1.jpg"] }),
    product("acme.com:2", { name: "Shampoo", show_on_site: false }),
    product("acme.com:3", { show_on_site: true, sold_for_other_maker: true, maker: "Other" }),
    product("sustaimarket.com:4", { brand: "Third", show_on_site: true, image_urls: ["https://sustaimarket.com/4.jpg"] }),
  ],
  details: [{ product_uid: "acme.com:1", field: "ingredients", value: "Olive oil" }, { product_uid: "acme.com:1", field: "internal_note", value: "x" }, { product_uid: "acme.com:1", field: "filter_group", value: "Bath and body" }],
  certifications: ["B Corp", "COSMOS", "USDA Organic"].map((certification) => ({ site: "acme.com", certification, certifier: "C", scope: "company" })),
  nameMatches: [{ site: "acme.com", brand: "Acme", certification: "COSMOS", certifier: "C", private_only: true }],
}
const all = (c) => [...c.groups.values()].flatMap((g) => Object.values(g))

test("only approved products are written, unless the copy is private", () => {
  assert.equal(publicCatalog(raw).info.products, 3)
  const copy = publicCatalog(raw, { includeUnapproved: true })
  assert.equal(copy.info.products, 4)
  assert.equal(copy.info.private, true)
})

test("private lists, name-only matches, internal fields and sources stay out", () => {
  const c = publicCatalog(raw)
  const text = JSON.stringify([c.list, all(c)])
  assert.doesNotMatch(text, /COSMOS|internal_note|filter_group|sustaimarket|product_uid|possibleMatches|"uid"|"from"|acme\.com:1/)
  const own = all(c).find((p) => p.brand === "Acme")
  assert.deepEqual(own.certifications.map((x) => x.certification), ["B Corp", "USDA Organic"])
  assert.deepEqual(all(c).find((p) => p.brand === "Other").certifications, [])
  const closing = all(c).find((p) => p.brand === "Third")
  assert.deepEqual([closing.url, closing.images, closing.noShopLink], [null, [], true])
})

test("a product's file can be found from its id", () => {
  const c = publicCatalog(raw)
  for (const { id } of c.list) assert.equal(c.groups.get(id.slice(0, 3))[id].id, id)
})

test("stops before writing a name visitors must not see, and keeps other people's files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-"))
  const bad = structuredClone(raw)
  bad.details[0].value = "From Sustaimarket"
  assert.throws(() => write(publicCatalog(bad), dir), /must not see/)
  assert.deepEqual(fs.readdirSync(dir), [])
  const catalog = publicCatalog(raw)
  write(catalog, dir)
  const categoryOf = new Map(catalog.list.map((r) => [r.id, r.c]))
  const info = JSON.parse(fs.readFileSync(path.join(dir, "info.json"), "utf8"))
  const listed = info.categories.flatMap(({ name, file, products }) => {
    const records = JSON.parse(fs.readFileSync(path.join(dir, "list", `${file}.json`), "utf8"))
    for (const column of Object.values(records)) if (Array.isArray(column)) assert.equal(column.length, products)
    assert.equal(records.id.length, products)
    for (const id of records.id) assert.equal(categoryOf.get(id), name)
    return records.id
  })
  assert.equal(listed.length, info.products)
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "other-"))
  fs.writeFileSync(path.join(other, "keep.txt"), "x")
  assert.throws(() => write(publicCatalog(raw), other), /other files/)
  assert.ok(fs.existsSync(path.join(other, "keep.txt")))
})

test("saved Sustaimarket photos are copied under the product's id", () => {
  const from = fs.mkdtempSync(path.join(os.tmpdir(), "photos-"))
  fs.writeFileSync(path.join(from, "4.jpg"), "photo")
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-"))
  const c = publicCatalog(raw, { photos: fs.readdirSync(from) })
  write(c, dir, from)
  const { id, images } = all(c).find((p) => p.brand === "Third")
  assert.deepEqual(images, [`/catalog/photo/${id}.jpg`])
  assert.equal(c.list.find((r) => r.id === id).im, images[0])
  assert.equal(fs.readFileSync(path.join(dir, "photo", `${id}.jpg`), "utf8"), "photo")
})

test("sizes of one item share a card, and each keeps its own page", () => {
  const sizes = ["8 oz", "16 oz"].map((s, i) => product(`acme.com:s${i}`, { name: `Hand Balm ${s}`, price: 10 + i * 6, show_on_site: true }))
  const c = publicCatalog({ ...raw, products: sizes, details: [], certifications: [] })
  assert.equal(c.info.products, 1)
  const pages = all(c)
  assert.equal(pages.length, 2)
  for (const p of pages) assert.deepEqual(p.sizes.map((s) => [s.label, s.price]), [["8 oz", 10], ["16 oz", 16]])
  // The page that isn't listed carries its own short record.
  assert.equal(pages.filter((p) => p.record).length, 1)
})

test("other colors keep their link and photo, without the internal id", () => {
  const versions = [{ name: "Soap", product_uid: "acme.com:1" }, { name: "Soap, Blue", product_uid: "acme.com:9", url: "https://acme.com/blue" }]
  const c = publicCatalog({ ...raw, details: [{ product_uid: "acme.com:1", field: "versions", value: versions }] })
  const own = all(c).find((p) => p.brand === "Acme")
  assert.deepEqual(own.details.versions, [{ name: "Soap", own: true }, { name: "Soap, Blue", url: "https://acme.com/blue" }])
  assert.doesNotThrow(() => write(c, fs.mkdtempSync(path.join(os.tmpdir(), "catalog-"))))
})

test("list files hold one column per field", () => {
  const list = [{ id: "a", n: "Tee", c: "Clothing", ox: 0 }, { id: "b", n: "Hat", c: "Clothing" }]
  assert.deepEqual(columns(list), { id: ["a", "b"], n: ["Tee", "Hat"], ox: [0, null] })
  const many = ["a", "b", "c", "d", "e"].map((id) => ({ id, c: "Clothing", ...(id === "c" ? { g: "Peru" } : {}) }))
  assert.deepEqual(columns(many).g, { 2: "Peru" })
})

test("a long category comes in parts, and each product says which part it is in", () => {
  const products = Array.from({ length: 3001 }, (_, i) => ({ ...raw.products[0], product_uid: `acme.com:p${i}`, name: `Soap ${"abcdefghij"[i % 10]}${i}x`, show_on_site: true }))
  const c = publicCatalog({ ...raw, products, details: [], certifications: [] })
  const [category] = c.info.categories
  assert.equal(category.parts, 2)
  assert.equal(category.products, 3001)
  const [one, two] = [c.lists.get(category.file), c.lists.get(`${category.file}-2`)]
  assert.deepEqual([one.length, two.length], [1501, 1500])
  assert.equal(new Set([...one, ...two].map((r) => r.id)).size, 3001)
  const page = (r) => c.groups.get(r.id.slice(0, 3))[r.id]
  assert.equal(page(one[0]).part, undefined)
  assert.equal(page(two[0]).part, 1)
})
