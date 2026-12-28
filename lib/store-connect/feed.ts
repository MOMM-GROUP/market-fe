import { XMLParser } from "fast-xml-parser"
import { toLink, toPrice, toStringOrNull, toText } from "./clean"
import { MAX_PRODUCTS, StoreConnectError, type FetchResult, type HttpGet, type StoreProduct } from "./types"

// Reads the product feed that stores already make for Google Shopping: XML, or a comma or tab separated file.

type Row = Record<string, unknown>

function splitTable(text: string, separator: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (char === '"' && cell === "") quoted = true
    else if (char === separator) {
      row.push(cell)
      cell = ""
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""))
      rows.push(row)
      row = []
      cell = ""
    } else cell += char
  }
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, "")])
  return rows
}

function readTable(text: string): Row[] | null {
  const firstLine = text.slice(0, text.search(/\r?\n|$/))
  const [header, ...rows] = splitTable(text, firstLine.includes("\t") ? "\t" : ",")
  const names = (header ?? []).map((name) => name.trim().toLowerCase().replace(/^g:/, "").replace(/\s+/g, "_"))
  if (!["id", "title", "link"].every((name) => names.includes(name))) return null
  return rows.map((row) => Object.fromEntries(names.map((name, index) => [name, row[index] ?? ""])))
}

function readXml(text: string): Row[] | null {
  let data: any
  try {
    data = new XMLParser({
      removeNSPrefix: true,
      parseTagValue: false,
      ignoreAttributes: false,
      attributeNamePrefix: "@",
      isArray: (name) => name === "item" || name === "entry",
    }).parse(text)
  } catch {
    return null
  }
  const items = data?.rss?.channel?.item ?? data?.RDF?.item ?? data?.feed?.entry
  return Array.isArray(items) ? items : null
}

export function readFeedRows(body: string): Row[] | null {
  const text = body.replace(/^\uFEFF/, "").trimStart()
  return text.startsWith("<") ? readXml(text) : readTable(text)
}

const first = (value: unknown): any => (Array.isArray(value) ? value[0] : value)

function linkOf(value: unknown): string | null {
  const link = first(value)
  return toLink(typeof link === "object" ? link?.["@href"] : link)
}

export function parseFeed(body: string): FetchResult {
  const rows = readFeedRows(body)
  if (!rows) {
    throw new StoreConnectError("That link isn't a product feed we can read. It needs at least id, title and link.")
  }

  const products = new Map<string, StoreProduct>()
  let complete = true
  for (const row of rows) {
    const id = toStringOrNull(first(row.id))
    const name = toText(first(row.title))
    const url = linkOf(row.link)
    if (!id || !name || !url) continue

    // Feeds list each size and color on its own row and tie them together with item_group_id.
    const group = toStringOrNull(first(row.item_group_id))
    const key = group ? `group:${group}` : id
    const { price, currency } = toPrice(toStringOrNull(first(row.sale_price)) ?? first(row.price))
    const availability = toStringOrNull(first(row.availability))?.toLowerCase().replace(/[\s_]+/g, "_")
    const available = availability ? availability !== "out_of_stock" : null
    const extraImages = [row.additional_image_link]
      .flat()
      .flatMap((value) => (typeof value === "string" ? value.split(/,(?=\s*https?:)/) : []))
    const images = [first(row.image_link), ...extraImages].map(toLink).filter((link): link is string => !!link)
    const options = [row.color, row.size, row.material, row.pattern].map((v) => toStringOrNull(first(v))).filter(Boolean)
    const variant = { id, title: options.join(" / ") || null, sku: toStringOrNull(first(row.mpn)), price, available }

    const existing = products.get(key)
    if (existing) {
      existing.variants.push(variant)
      existing.images = [...new Set([...existing.images, ...images])]
      if (price !== null && (existing.price === null || price < existing.price)) existing.price = price
      if (available !== null) existing.available = existing.available || available
      continue
    }
    if (products.size >= MAX_PRODUCTS) {
      complete = false
      continue
    }
    products.set(key, {
      externalId: key,
      name,
      url,
      description: toText(first(row.description)),
      brand: toText(first(row.brand)),
      productType: toText(first(row.product_type)) ?? toText(first(row.google_product_category)),
      price,
      currency,
      available,
      gtin: toStringOrNull(first(row.gtin)),
      images,
      tags: [],
      variants: [variant],
    })
  }
  return { products: [...products.values()], complete }
}

export async function fetchFeed(get: HttpGet, url: string): Promise<FetchResult> {
  const response = await get(url)
  if (response.status !== 200) {
    throw new StoreConnectError("We couldn't open that product feed. Please check that the link is public.")
  }
  return parseFeed(response.body)
}
