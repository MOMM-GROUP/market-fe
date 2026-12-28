import { expect, test } from "@playwright/test"
import { toPrice, toText } from "../../lib/store-connect/clean"
import { detectStore } from "../../lib/store-connect/detect"
import { parseFeed } from "../../lib/store-connect/feed"
import { emailMatchesStore } from "../../lib/store-connect/ownership"
import { isAllowed } from "../../lib/store-connect/robots"
import { assertSafeUrl, isPublicAddress } from "../../lib/store-connect/safe-get"
import { open, seal } from "../../lib/store-connect/secrets"
import { fetchShopifyLink } from "../../lib/store-connect/shopify-link"
import type { HttpGet } from "../../lib/store-connect/types"
import { fetchWooCommerce, woocommerceApprovalUrl } from "../../lib/store-connect/woocommerce"

/** A pretend internet: any address that isn't listed answers 404. */
function web(pages: Record<string, unknown>, calls: string[] = []): HttpGet {
  return async (url) => {
    calls.push(url)
    const page = pages[url]
    const body = typeof page === "string" ? page : JSON.stringify(page ?? "")
    return { status: page === undefined ? 404 : 200, headers: {}, body, url }
  }
}

const shopifyProduct = (id: number, extra = {}) => ({
  id,
  title: `Soap ${id}`,
  handle: `soap-${id}`,
  body_html: "<p>Made with <b>olive oil</b> &amp; clay</p><script>alert(1)</script>",
  vendor: "Good Soap",
  product_type: "Soap",
  tags: ["vegan"],
  variants: [
    { id: 1, title: "Large", sku: "L", price: "12.00", available: false },
    { id: 2, title: "Small", sku: "S", price: "8.50", available: true },
  ],
  images: [{ src: "https://cdn.example/soap.jpg" }],
  ...extra,
})
const page = (n: number) => `https://shop.example/products.json?limit=250&page=${n}`

test("reads every page of a Shopify store", async () => {
  const get = web({
    [page(1)]: { products: Array.from({ length: 250 }, (_, i) => shopifyProduct(i + 1)) },
    [page(2)]: { products: [shopifyProduct(251)] },
    "https://shop.example/meta.json": { currency: "USD" },
  })
  const { products, complete } = await fetchShopifyLink(get, "https://shop.example")
  expect(products).toHaveLength(251)
  expect(complete).toBe(true)
  expect(products[0]).toMatchObject({
    name: "Soap 1",
    url: "https://shop.example/products/soap-1",
    description: "Made with olive oil & clay",
    price: 8.5,
    currency: "USD",
    available: true,
  })
})

test("stays out of a Shopify store whose robots.txt says no", async () => {
  const calls: string[] = []
  const get = web(
    { "https://shop.example/robots.txt": "User-agent: *\nDisallow: /products.json", [page(1)]: { products: [shopifyProduct(1)] } },
    calls,
  )
  await expect(fetchShopifyLink(get, "https://shop.example")).rejects.toThrow(/robots\.txt/)
  expect(calls).toEqual(["https://shop.example/robots.txt"])
})

test("robots.txt rules", () => {
  const robots = "User-agent: Other\nDisallow: /\n\nUser-agent: *\nDisallow: /cart\nDisallow: /*.json$\nAllow: /meta.json"
  expect(isAllowed(robots, "/products")).toBe(true)
  expect(isAllowed(robots, "/cart/1")).toBe(false)
  expect(isAllowed(robots, "/a.json")).toBe(false)
  expect(isAllowed(robots, "/a.json?page=1")).toBe(true)
  expect(isAllowed(robots, "/meta.json")).toBe(true)
  expect(isAllowed("", "/x")).toBe(true)
})

test("reads an XML feed and groups sizes into one product", () => {
  const { products } = parseFeed(`<?xml version="1.0"?><rss xmlns:g="http://base.google.com/ns/1.0"><channel>
    <item><g:id>1</g:id><g:title>Tee &amp; Co</g:title><g:link>https://a.example/tee</g:link><g:price>20.00 USD</g:price>
      <g:item_group_id>T</g:item_group_id><g:size>S</g:size><g:availability>out of stock</g:availability></item>
    <item><g:id>2</g:id><g:title>Tee</g:title><g:link>https://a.example/tee</g:link><g:price>18.00 USD</g:price>
      <g:item_group_id>T</g:item_group_id><g:size>M</g:size><g:availability>in_stock</g:availability></item>
    <item><g:id>3</g:id><g:title>Bad</g:title><g:link>javascript:alert(1)</g:link></item>
  </channel></rss>`)
  expect(products).toHaveLength(1)
  expect(products[0]).toMatchObject({ name: "Tee & Co", price: 18, currency: "USD", available: true })
  expect(products[0].variants.map((v) => v.title)).toEqual(["S", "M"])
})

test("reads a spreadsheet feed with quotes and line breaks", () => {
  const { products } = parseFeed(
    'id,title,link,price,image link,description\r\n1,"Mug, blue",https://a.example/mug,"$1,299.00",https://a.example/m.jpg,"He said ""hi""\nthere"\r\n',
  )
  expect(products[0]).toMatchObject({
    name: "Mug, blue",
    price: 1299,
    images: ["https://a.example/m.jpg"],
    description: 'He said "hi"\nthere',
  })
})

test("rejects a page that isn't a feed", () => {
  expect(() => parseFeed("<html><body>Hello</body></html>")).toThrow(/product feed/)
})

test("works out what was pasted", async () => {
  const shopify = web({ "https://shop.example/": "<html></html>", [page(1)]: { products: [shopifyProduct(1)] } })
  expect(await detectStore(shopify, "shop.example")).toEqual({ kind: "shopify_link", address: "https://shop.example" })

  const woo = web({
    "https://woo.example/shop/": "<html></html>",
    "https://woo.example/shop/wp-json/": { namespaces: ["wp/v2", "wc/v3"] },
  })
  expect(await detectStore(woo, "https://woo.example/shop/")).toEqual({
    kind: "woocommerce",
    address: "https://woo.example/shop",
  })

  const feed = web({ "https://a.example/feed.csv": "id,title,link\n1,Mug,https://a.example/mug" })
  expect((await detectStore(feed, "https://a.example/feed.csv")).kind).toBe("feed")

  await expect(detectStore(web({}), "https://www.amazon.com/stores/x")).rejects.toThrow(/Amazon/)
  await expect(detectStore(web({}), "nothing.example")).rejects.toThrow(/couldn't find a product list/)
})

test("WooCommerce asks for read-only access and reads products", async () => {
  const url = new URL(
    woocommerceApprovalUrl("https://woo.example", { state: "s", returnUrl: "https://m/r", callbackUrl: "https://m/c" }),
  )
  expect(url.pathname).toBe("/wc-auth/v1/authorize")
  expect(url.searchParams.get("scope")).toBe("read")

  const base = "https://woo.example/wp-json/wc/v3"
  const item = { id: 7, name: "Balm", permalink: "https://woo.example/balm", price: "9.00", stock_status: "instock" }
  const get = web({
    [`${base}/data/currencies/current`]: { code: "USD" },
    [`${base}/products?status=publish&orderby=id&order=asc&per_page=100&page=1`]: [
      item,
      { ...item, id: 8, catalog_visibility: "hidden" },
    ],
  })
  const { products } = await fetchWooCommerce(get, "https://woo.example", { consumerKey: "k", consumerSecret: "s" })
  expect(products).toHaveLength(1)
  expect(products[0]).toMatchObject({ name: "Balm", price: 9, currency: "USD", available: true })
})

test("refuses private network addresses", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"]) {
    expect(isPublicAddress(address), address).toBe(false)
  }
  expect(isPublicAddress("8.8.8.8")).toBe(true)
  expect(isPublicAddress("2606:4700::1111")).toBe(true)
  for (const url of ["http://a.example", "https://127.0.0.1", "https://[::1]/", "https://0x7f.1", "https://a.example:8443", "file:///etc/passwd"]) {
    expect(() => assertSafeUrl(url), url).toThrow()
  }
})

test("store keys only open for the connection they were saved for", () => {
  process.env.STORE_CONNECT_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64")
  const sealed = seal("secret", "one")
  expect(sealed).not.toContain("secret")
  expect(open(sealed, "one")).toBe("secret")
  expect(() => open(sealed, "two")).toThrow()
})

test("cleans prices and text", () => {
  expect(toPrice("19,99 EUR")).toEqual({ price: 19.99, currency: "EUR" })
  expect(toPrice("1.299,00 EUR").price).toBe(1299)
  expect(toPrice("")).toEqual({ price: null, currency: null })
  expect(toText("a&#x1F600;b &unknown; <br>c")).toBe("a😀b &unknown;\nc")
})

test("a sign-in email only matches its own domain", () => {
  expect(emailMatchesStore("sam@shop.com", "https://www.shop.com")).toBe(true)
  expect(emailMatchesStore("sam@shop.com", "https://notshop.com")).toBe(false)
  expect(emailMatchesStore("sam@gmail.com", "https://shop.com")).toBe(false)
  expect(emailMatchesStore("sam@com", "https://shop.com")).toBe(false)
  expect(emailMatchesStore(null, "https://shop.com")).toBe(false)
})
