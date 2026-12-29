import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"
import zlib from "node:zlib"

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "exports-"))
process.env.MOMM_EXPORT_DIR = dir
const { addBatches, build } = await import("./data.mjs")
const save = (name, rows) => fs.writeFileSync(path.join(dir, name), zlib.gzipSync(rows.map((r) => JSON.stringify(r)).join("\n")))

test("batches that aren't in the database yet are added from the export files", () => {
  const row = (n, product) => ({ product_uid: `pan.com:${n}`, source: "pan.com", brand: "Pan", product, type: "Skillet", price: 50, currency: "USD", source_url: "https://pan.com/x" })
  save("batch12_products_own_slim_2026-12-28_1000.jsonl.gz", [row(1, "Old name")])
  save("batch12_products_own_slim_2026-12-28_1446.jsonl.gz", [row(1, "Skillet"), row(2, "Already loaded")])
  save("batch13a_products_own_slim_2026-12-28_1500.jsonl.gz", [{ ...row(3, "Shirt"), versions: [{ name: "Blue" }] }])
  save("batch12_details_own_2026-12-28_1446.jsonl.gz", [
    { product_uid: "pan.com:1", field: "coating", value: "none" },
    { product_uid: "pan.com:1", field: "terms_status", value: "bans" },
    { product_uid: "pan.com:2", field: "coating", value: "wrong" },
  ])
  const loaded = { ...row(2), name: "From the database" }
  const raw = addBatches({ origin: "t", products: [loaded], details: [], certifications: [], nameMatches: [] }, ["12", "13"])
  assert.deepEqual(raw.products.map((p) => p.name), ["From the database", "Skillet", "Shirt"])
  // The terms result is private, and a loaded product keeps the database's details.
  assert.deepEqual(raw.details.map((d) => [d.product_uid, d.field]), [["pan.com:1", "coating"], ["pan.com:3", "versions"]])
  assert.equal(build(raw).products.length, 3)
  assert.throws(() => addBatches(raw, ["99"]), /batch 99/)
})

test("a batch's B Corp brands get their certification on their own products only", () => {
  const row = (n, more) => ({ product_uid: `soap.com:${n}`, source: "soap.com", brand: "Soap Co", product: `Soap ${n}`, type: "Soap", ...more })
  save("batch2_products_own_slim_2026-12-28_2000.jsonl.gz", [row(1)])
  save("batch2_products_resold_slim_2026-12-28_2000.jsonl.gz", [row(2, { sold_for_other_maker: true, maker: "Other" })])
  save("batch2_certifications_2026-12-28_2000.jsonl.gz", [
    { site: "soap.com", certification: "B Corp", certifier: "B Lab", data_as_of: "2025-06", scope: "company" },
    { site: "soap.com", certification: "COSMOS", scope: "company" },
    { site: "pan.com", certification: "B Corp", data_as_of: "2020-01" },
  ])
  const loaded = { site: "pan.com", certification: "B Corp", data_as_of: "2025-06" }
  const raw = addBatches({ origin: "t", products: [], details: [], certifications: [loaded], nameMatches: [] }, ["2"])
  // The database's own record wins over the file's.
  assert.deepEqual(raw.certifications.map((c) => [c.site, c.certification, c.data_as_of]), [["pan.com", "B Corp", "2025-06"], ["soap.com", "B Corp", "2025-06"]])
  const shown = Object.fromEntries(build(raw).products.map((p) => [p.name, p.certifications.map((c) => c.certification)]))
  assert.deepEqual(shown, { "Soap 1": ["B Corp"], "Soap 2": [] })
})
