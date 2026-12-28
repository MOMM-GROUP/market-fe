import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = {
  title: "Terms of use - MOMM",
  description: "The rules for using MOMM.",
  alternates: { canonical: "https://www.momm.group/terms" },
}

export default function TermsPage() {
  return (
    <TextPage title="Terms of use" updated="December 28, 2026" intro="By using MOMM, you agree to these terms.">
      <h2>What MOMM is</h2>
      <p>
        MOMM is a guide to products sold by other companies. We don&rsquo;t sell, ship or take payment for them. When you buy,
        your agreement is with the shop, and its prices, shipping and returns apply.
      </p>
      <h2>Product information</h2>
      <p>
        Product details come from brands, sellers and certification lists, and can be wrong or out of date. Prices and stock
        change. Always check the shop&rsquo;s page and the package, especially for allergies. Nothing on MOMM is medical advice.
      </p>
      <h2>Your account</h2>
      <p>Keep your sign-in details private, and give us accurate information. We may close accounts that break these terms.</p>
      <h2>If you sell on MOMM</h2>
      <p>
        Only connect a store you&rsquo;re allowed to speak for, and only share photos and text you have the right to share. You
        can ask us to remove them at any time.
      </p>
      <h2>What isn&rsquo;t allowed</h2>
      <ul>
        <li>Posting false claims about a product or company.</li>
        <li>Trying to break into the site, or to get at other people&rsquo;s information.</li>
        <li>Copying the catalog in bulk without our written permission.</li>
      </ul>
      <h2>Names and logos</h2>
      <p>Brand names, logos and certification marks belong to their owners. Showing one doesn&rsquo;t mean the owner endorses MOMM.</p>
      <h2>No guarantees</h2>
      <p>
        We work to keep MOMM accurate and running, but we provide it as is and can&rsquo;t promise it will always be either. As
        far as the law allows, MOMM isn&rsquo;t responsible for losses that come from using it.
      </p>
      <h2>Changes and questions</h2>
      <p>
        We&rsquo;ll change the date above when these terms change. <Link href="/contact">Contact us</Link> with questions, or to
        ask for a listing to be corrected or removed.
      </p>
    </TextPage>
  )
}
