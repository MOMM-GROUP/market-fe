import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = { title: "Vendor help - MOMM" }

export default function VendorHelpPage() {
  return (
    <TextPage title="Vendor help">
      <h2>How do I add my products?</h2>
      <p>
        Go to <Link href="/vendor/connect">Connect your store</Link> and paste your store&rsquo;s address. We bring in your
        products from there. You don&rsquo;t need to add them one by one.
      </p>
      <h2>Which stores can I connect?</h2>
      <ul>
        <li>
          <strong>Shopify:</strong> paste your store&rsquo;s address.
        </li>
        <li>
          <strong>WooCommerce:</strong> paste your address, then approve read-only access in your store.
        </li>
        <li>
          <strong>Any other store:</strong> paste the link to your Google Shopping product feed, or to a published Google
          Sheet with id, title, link, price and image_link columns.
        </li>
      </ul>
      <p>We can&rsquo;t connect Amazon or Etsy shops yet.</p>
      <h2>Why aren&rsquo;t my products on MOMM yet?</h2>
      <p>
        We review products before they appear. You can see where each one stands on{" "}
        <Link href="/vendor/products">your products page</Link>.
      </p>
      <h2>How do I change a price, photo or description?</h2>
      <p>
        Change it in your own store. Then press &ldquo;Check now&rdquo; on{" "}
        <Link href="/vendor/connect">Connect your store</Link> to bring in the change.
      </p>
      <h2>Where are my orders?</h2>
      <p>In your own store. Shoppers buy on your site, so MOMM never handles orders, payments, shipping or returns.</p>
      <h2>How do I take my products down?</h2>
      <p>
        Press &ldquo;Disconnect&rdquo; on <Link href="/vendor/connect">Connect your store</Link>.
      </p>
      <h2>Something else?</h2>
      <p>
        <Link href="/contact">Contact us</Link>.
      </p>
    </TextPage>
  )
}
