import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { Readable } from "node:stream"
import { fabricsIn, dropped } from "./public/fabrics.js"
import { ebay, feed, listing, rows, search, settings } from "./secondhand.mjs"

const none = { noBrands: [], noFabrics: [], onlyFabrics: [], needFabric: false, sites: [], size: "", max: 0 }
const item = (o) => listing({ site: "X", title: "Dress", url: "https://x.example/1", ...o })

test("reads fabrics under their other names", () => {
  assert.deepEqual(fabricsIn("95% Viscose, 5% Elastane"), ["Rayon or viscose", "Spandex"])
  assert.deepEqual(fabricsIn("Vegan leather jacket"), ["Faux leather or fur"])
  assert.deepEqual(fabricsIn("polyester-free, no nylon, 100% cotton"), ["Cotton"])
  assert.deepEqual(fabricsIn("Silky furry woolen look"), [])
})

test("leaves out brands and fabrics", () => {
  const f = { ...none, noBrands: ["Shein", "Levis"], noFabrics: ["Polyester"] }
  assert.equal(dropped(item({ brand: "SHEIN" }), f), "brand")
  assert.equal(dropped(item({ title: "shein summer dress" }), f), "brand")
  assert.equal(dropped(item({ brand: "Levi's" }), f), "brand")
  assert.equal(dropped(item({ brand: "Sheinwald" }), f), null)
  assert.equal(dropped(item({ material: "Cotton/Polyester" }), f), "fabric")
  assert.equal(dropped(item({}), f), null)
  assert.equal(dropped(item({}), { ...f, needFabric: true }), "unknown")
})

test("only cotton needs a fabric list, not just a title", () => {
  const f = { ...none, onlyFabrics: ["Cotton"] }
  assert.equal(dropped(item({ material: "Cotton" }), f), null)
  assert.equal(dropped(item({ material: "Cotton, Spandex" }), f), "fabric")
  assert.equal(dropped(item({ title: "Cotton dress" }), f), "unknown")
  assert.equal(dropped(item({ material: "Unknown" }), f), "unknown")
})

test("reads quoted feed cells across chunks", async () => {
  const got = []
  for await (const r of rows(Readable.from(['a,"b ""q""\n', 'x",c\r\n1,', ",3"]), ",")) got.push(r)
  assert.deepEqual(got, [["a", 'b "q"\nx', "c"], ["1", "", "3"]])
})

test("searches a product feed and skips new items", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "momm-"))
  t.after(() => fs.rmSync(dir, { recursive: true }))
  const file = path.join(dir, "Some_Site.csv")
  fs.writeFileSync(file, "TITLE,BRAND,PRICE,SALE_PRICE,LINK,MATERIAL,CONDITION\nLinen dress,Acme,50.00 USD,40.00 USD,https://s.example/1,Linen,used\nLinen dress,Acme,50 USD,,https://s.example/2,Linen,new\nLinen dress,Bad,5 USD,,javascript:alert(1),,used\n")
  const got = await feed(file)("LINEN dress")
  assert.deepEqual(got.map((i) => [i.site, i.price, i.currency, i.url]), [["Some Site", 40, "USD", "https://s.example/1"], ["Some Site", 5, "USD", null]])
})

test("gets brand and fabric from each eBay listing", async () => {
  const asked = []
  const fake = async (url, o) => {
    asked.push(url)
    const body = url.includes("oauth2") ? { access_token: "t", expires_in: 7200 }
      : url.includes("item_summary") ? { itemSummaries: [{ itemId: "v1|1|0", title: "Dress", price: { value: "20.00", currency: "USD" }, itemWebUrl: "https://www.ebay.com/itm/1" }, { itemId: "v1|2|0", title: "Gone" }] }
      : url.includes("v1%7C1%7C0") ? { brand: "Zara", localizedAspects: [{ name: "Material", value: "Polyester" }, { name: "Country of Origin", value: "Spain" }] } : null
    if (body && !url.includes("oauth2")) assert.equal(o.headers.authorization, "Bearer t")
    return { ok: !!body, status: body ? 200 : 404, json: async () => body }
  }
  const got = await ebay({ ebayId: "a", ebaySecret: "b" }, fake)("dress")
  assert.equal(got.length, 1)
  assert.deepEqual([got[0].brand, got[0].fabrics, got[0].fabricListed], ["Zara", ["Polyester"], true])
  assert.equal(asked.filter((u) => u.includes("oauth2")).length, 1)
})

test("one site failing keeps the others, and sites take turns", async (t) => {
  t.mock.method(console, "error", () => {})
  const r = await search("x", [["A", async () => [1, 2]], ["B", async () => { throw new Error("down") }], ["C", async () => [3]]])
  assert.deepEqual(r.items, [1, 3, 2])
  assert.deepEqual(r.sites.map((s) => s.failed), [false, true, false])
})

test("reads keys from the preview settings file", (t) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "momm-")), "p.env")
  t.after(() => fs.rmSync(path.dirname(file), { recursive: true }))
  fs.writeFileSync(file, "EBAY_CLIENT_ID='abc'\n# note\nEBAY_CLIENT_SECRET=x=y\n")
  const s = settings({ MOMM_PREVIEW_ENV: file })
  assert.deepEqual([s.ebayId, s.ebaySecret], ["abc", "x=y"])
})

test("serves the secondhand page and results", async (t) => {
  const { createServer } = await import("./server.mjs")
  const asked = []
  const server = createServer({ products: [], byId: new Map() }, 80, async (q) => (asked.push(q), { sites: [], items: [] }))
  t.after(() => server.close())
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const ask = (p) => new Promise((ok) => http.get({ port: server.address().port, host: "127.0.0.1", path: p, headers: { host: "localhost:80" } }, (res) => {
    let body = ""
    res.on("data", (d) => (body += d)).on("end", () => ok({ status: res.statusCode, body }))
  }))
  assert.equal((await ask("/secondhand")).status, 200)
  assert.equal((await ask("/fabrics.js")).status, 200)
  assert.equal((await ask("/secondhand.mjs")).status, 404)
  assert.deepEqual(JSON.parse((await ask("/api/secondhand?q=%20red+dress%20")).body), { sites: [], items: [] })
  assert.deepEqual(asked, ["red dress"])
  assert.equal(JSON.parse((await ask("/api/secondhand?sample=1")).body).sample, true)
})
