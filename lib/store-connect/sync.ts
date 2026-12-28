import type { SupabaseClient } from "@supabase/supabase-js"
import { fetchFeed } from "./feed"
import { safeGet } from "./safe-get"
import { open } from "./secrets"
import { fetchShopifyLink } from "./shopify-link"
import { StoreConnectError, type FetchResult, type HttpGet, type StoreKind } from "./types"
import { fetchWooCommerce } from "./woocommerce"

export interface StoreConnection {
  id: string
  kind: StoreKind
  address: string
  status: string
  credentials: string | null
}

function fetchProducts(get: HttpGet, connection: StoreConnection): Promise<FetchResult> {
  switch (connection.kind) {
    case "shopify_link":
      return fetchShopifyLink(get, connection.address)
    case "feed":
      return fetchFeed(get, connection.address)
    case "woocommerce":
      if (!connection.credentials) throw new StoreConnectError("Please approve access in your store first.")
      return fetchWooCommerce(get, connection.address, JSON.parse(open(connection.credentials, connection.id)))
  }
}

/** Copies a vendor's current products in. Approval is never touched here: new products always wait for review. */
export async function syncStore(db: SupabaseClient, connection: StoreConnection, get: HttpGet = safeGet) {
  const startedAt = new Date().toISOString()
  const save = async (values: Record<string, unknown>) => {
    const { error } = await db
      .from("store_connections")
      .update({ ...values, last_attempt_at: startedAt })
      .eq("id", connection.id)
      .neq("status", "disconnected")
    if (error) throw error
  }

  try {
    const { products, complete } = await fetchProducts(get, connection)
    if (products.length === 0) throw new StoreConnectError("We connected, but found no products there.")

    const rows = [...new Map(products.map((product) => [product.externalId, product])).values()].map((product) => ({
      connection_id: connection.id,
      external_id: product.externalId,
      name: product.name,
      url: product.url,
      description: product.description,
      brand: product.brand,
      product_type: product.productType,
      price: product.price,
      currency: product.currency,
      available: product.available,
      gtin: product.gtin,
      images: product.images,
      tags: product.tags,
      variants: product.variants,
      last_seen_at: startedAt,
      removed_at: null,
    }))
    for (let i = 0; i < rows.length; i += 250) {
      const { error } = await db
        .from("store_products")
        .upsert(rows.slice(i, i + 250), { onConflict: "connection_id,external_id" })
      if (error) throw error
    }

    if (complete) {
      const { error } = await db
        .from("store_products")
        .update({ removed_at: startedAt })
        .eq("connection_id", connection.id)
        .lt("last_seen_at", startedAt)
        .is("removed_at", null)
      if (error) throw error
    }

    await save({ status: "connected", last_error: null, last_synced_at: startedAt, product_count: rows.length })
    return { ok: true as const, count: rows.length }
  } catch (error) {
    // A failed read keeps the products from last time.
    const message =
      error instanceof StoreConnectError ? error.message : "Something went wrong on our side. We'll try again."
    if (!(error instanceof StoreConnectError)) console.error(`Store sync failed for ${connection.id}:`, error)
    await save({ status: "error", last_error: message })
    return { ok: false as const, message }
  }
}
