import { toLink, toPrice, toStringOrNull, toText } from "./clean"
import { MAX_PRODUCTS, StoreConnectError, type FetchResult, type HttpGet, type StoreProduct } from "./types"

const PAGE_SIZE = 100

/** The WooCommerce page where a store owner approves read-only access. */
export function woocommerceApprovalUrl(store: string, options: { state: string; returnUrl: string; callbackUrl: string }) {
  const url = new URL(`${store}/wc-auth/v1/authorize`)
  url.searchParams.set("app_name", "MOMM")
  url.searchParams.set("scope", "read")
  // WooCommerce sends this value back with the keys, which is how we know whose keys they are.
  url.searchParams.set("user_id", options.state)
  url.searchParams.set("return_url", options.returnUrl)
  url.searchParams.set("callback_url", options.callbackUrl)
  return url.href
}

export async function looksLikeWooCommerce(get: HttpGet, store: string): Promise<boolean> {
  const response = await get(`${store}/wp-json/`)
  if (response.status !== 200) return false
  try {
    const { namespaces } = JSON.parse(response.body)
    return Array.isArray(namespaces) && namespaces.includes("wc/v3")
  } catch {
    return false
  }
}

export function parseWooProducts(items: any[], currency: string | null): StoreProduct[] {
  return items.flatMap((item) => {
    const url = toLink(item?.permalink)
    const name = toText(item?.name)
    if (!item?.id || !name || !url) return []
    return [
      {
        externalId: String(item.id),
        name,
        url,
        description: toText(item.description) ?? toText(item.short_description),
        brand: toStringOrNull(item.brands?.[0]?.name),
        productType: toText(item.categories?.[0]?.name),
        price: toPrice(item.price || null).price,
        currency,
        available: item.stock_status ? item.stock_status !== "outofstock" : null,
        gtin: toStringOrNull(item.global_unique_id),
        images: (item.images ?? []).map((image: any) => toLink(image?.src)).filter(Boolean),
        tags: (item.tags ?? []).map((tag: any) => toText(tag?.name)).filter(Boolean),
        variants: [],
      },
    ]
  })
}

export async function fetchWooCommerce(
  get: HttpGet,
  store: string,
  keys: { consumerKey: string; consumerSecret: string },
): Promise<FetchResult> {
  const headers = {
    Authorization: `Basic ${Buffer.from(`${keys.consumerKey}:${keys.consumerSecret}`).toString("base64")}`,
  }
  const read = async (path: string) => {
    const response = await get(`${store}/wp-json/wc/v3/${path}`, { headers })
    if (response.status === 401 || response.status === 403) {
      throw new StoreConnectError("Your store no longer accepts our access. Please connect it again.")
    }
    try {
      if (response.status === 200) return JSON.parse(response.body)
    } catch {
      // Falls through to the message below.
    }
    throw new StoreConnectError("Your store didn't send its product list. Please try again later.")
  }

  const currency = await read("data/currencies/current").then(
    (data) => toStringOrNull(data?.code),
    () => null,
  )
  const products: StoreProduct[] = []
  for (let page = 1; page <= MAX_PRODUCTS / PAGE_SIZE; page++) {
    const items = await read(`products?status=publish&orderby=id&order=asc&per_page=${PAGE_SIZE}&page=${page}`)
    if (!Array.isArray(items)) throw new StoreConnectError("Your store sent a product list we couldn't read.")
    products.push(
      ...parseWooProducts(
        items.filter((item) => item?.catalog_visibility !== "hidden"),
        currency,
      ),
    )
    if (items.length < PAGE_SIZE) return { products, complete: true }
  }
  return { products, complete: false }
}
