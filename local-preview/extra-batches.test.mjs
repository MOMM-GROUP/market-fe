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
