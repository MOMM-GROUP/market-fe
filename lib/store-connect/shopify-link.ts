import { toLink, toPrice, toStringOrNull, toText } from "./clean"
import { loadRobots } from "./robots"
import { MAX_PRODUCTS, StoreConnectError, type FetchResult, type HttpGet, type StoreProduct } from "./types"

const PAGE_SIZE = 250
const pagePath = (page: number) => `/products.json?limit=${PAGE_SIZE}&page=${page}`

export function parseShopifyProducts(items: any[], origin: string, currency: string | null): StoreProduct[] {
  return items.flatMap((item) => {
    const name = toStringOrNull(item?.title)
    if (!item?.id || !name || !item.handle) return []
    const variants = (Array.isArray(item.variants) ? item.variants : []).map((variant: any) => ({
      id: String(variant.id),
      title: variant.title === "Default Title" ? null : toStringOrNull(variant.title),
      sku: toStringOrNull(variant.sku),
      price: toPrice(variant.price).price,
      available: typeof variant.available === "boolean" ? variant.available : null,
    }))
    const prices = variants.map((v: any) => v.price).filter((price: number | null) => price !== null)
    const stock = variants.map((v: any) => v.available).filter((available: boolean | null) => available !== null)
    return [
      {
        externalId: String(item.id),
        name,
        url: `${origin}/products/${encodeURIComponent(item.handle)}`,
        description: toText(item.body_html),
        brand: toStringOrNull(item.vendor),
        productType: toStringOrNull(item.product_type),
        price: prices.length ? prices.reduce((low: number, price: number) => Math.min(low, price)) : null,
        currency,
        available: stock.length ? stock.includes(true) : null,
        gtin: null,
        images: (Array.isArray(item.images) ? item.images : []).map((image: any) => toLink(image?.src)).filter(Boolean),
        tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
        variants,
      },
    ]
  })
}

async function readPage(get: HttpGet, origin: string, page: number): Promise<any[] | null> {
  const response = await get(origin + pagePath(page))
  if (response.status !== 200) return null
  try {
    const data = JSON.parse(response.body)
    return Array.isArray(data?.products) ? data.products : null
  } catch {
    return null
  }
}

export async function looksLikeShopify(get: HttpGet, origin: string): Promise<boolean> {
  const allowed = await loadRobots(get, origin)
  if (!allowed(pagePath(1))) return false
  const products = await readPage(get, origin, 1)
  // Other software can answer at this address too, so check for Shopify's own fields.
  return Boolean(products?.length && products[0].handle && Array.isArray(products[0].variants))
}

export async function fetchShopifyLink(get: HttpGet, origin: string): Promise<FetchResult> {
  const allowed = await loadRobots(get, origin)
  if (!allowed(pagePath(1))) {
    throw new StoreConnectError(
      "Your store's settings (robots.txt) ask programs not to read its product list. You can share a product feed instead.",
    )
  }

  let currency: string | null = null
  if (allowed("/meta.json")) {
    const meta = await get(`${origin}/meta.json`)
    try {
      currency = meta.status === 200 ? toStringOrNull(JSON.parse(meta.body)?.currency) : null
    } catch {
      currency = null
    }
  }

  const products: StoreProduct[] = []
  for (let page = 1; page <= MAX_PRODUCTS / PAGE_SIZE; page++) {
    const items = await readPage(get, origin, page)
    if (!items) {
      throw new StoreConnectError("Your store didn't send its product list. It may be password protected right now.")
    }
    products.push(...parseShopifyProducts(items, origin, currency))
    if (items.length < PAGE_SIZE) return { products, complete: true }
  }
  return { products, complete: false }
}
