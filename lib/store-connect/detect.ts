import { readFeedRows } from "./feed"
import { loadRobots } from "./robots"
import { assertSafeUrl } from "./safe-get"
import { looksLikeShopify } from "./shopify-link"
import { StoreConnectError, type HttpGet, type StoreKind } from "./types"
import { looksLikeWooCommerce } from "./woocommerce"

const FEED_HELP =
  "If you sell on Google Shopping, your store already makes a product feed. Paste that link, or a published Google Sheet with id, title, link, price and image_link columns."

/** Works out what a vendor pasted, so that they never have to know which kind of store they have. */
export async function detectStore(get: HttpGet, input: string): Promise<{ kind: StoreKind; address: string }> {
  const typed = input.trim()
  const url = assertSafeUrl(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`)

  if (/(^|\.)(amazon\.[a-z.]+|amzn\.to|a\.co)$/.test(url.hostname)) {
    throw new StoreConnectError(`We can't connect Amazon stores yet. Paste your own website instead. ${FEED_HELP}`)
  }
  if (/(^|\.)etsy\.com$/.test(url.hostname)) {
    throw new StoreConnectError(`We can't connect Etsy shops yet. Paste your own website instead. ${FEED_HELP}`)
  }

  const page = await get(url.href)
  if (page.status === 200) {
    const rows = readFeedRows(page.body)
    if (rows?.length && ["id", "title", "link"].every((name) => rows[0][name])) return { kind: "feed", address: url.href }
  }

  // Follow the store's own redirect, for example from example.com to www.example.com.
  const landed = new URL(page.url)
  if (await looksLikeShopify(get, landed.origin)) return { kind: "shopify_link", address: landed.origin }

  // WordPress can live in a folder, such as example.com/shop.
  const allowed = await loadRobots(get, landed.origin)
  const folder = landed.pathname.split("/").filter(Boolean)[0]
  for (const base of folder ? ["", `/${folder}`] : [""]) {
    if (allowed(`${base}/wp-json/`) && (await looksLikeWooCommerce(get, landed.origin + base))) {
      return { kind: "woocommerce", address: landed.origin + base }
    }
  }
  throw new StoreConnectError(`We couldn't find a product list at that address. ${FEED_HELP}`)
}
