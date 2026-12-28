export type StoreKind = "shopify_link" | "woocommerce" | "feed"

export interface StoreVariant {
  id: string
  title: string | null
  sku: string | null
  price: number | null
  available: boolean | null
}

/** One product as the vendor's own store describes it, whichever store it came from. */
export interface StoreProduct {
  externalId: string
  name: string
  url: string
  description: string | null
  brand: string | null
  productType: string | null
  price: number | null
  currency: string | null
  available: boolean | null
  gtin: string | null
  images: string[]
  tags: string[]
  variants: StoreVariant[]
}

export interface FetchResult {
  products: StoreProduct[]
  /** False when we stopped at a limit, so products we did not see may still exist. */
  complete: boolean
}

/** An error whose message is written for the vendor to read. */
export class StoreConnectError extends Error {}

export interface HttpResponse {
  status: number
  headers: Record<string, string>
  body: string
  url: string
}

export type HttpGet = (url: string, options?: { headers?: Record<string, string> }) => Promise<HttpResponse>

export const MAX_PRODUCTS = 5000
