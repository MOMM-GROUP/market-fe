import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = {
  title: "How MOMM makes money",
  description: "How ads and referral links work on MOMM, and what they never change.",
  alternates: { canonical: "https://www.momm.group/disclosure" },
}

export default function DisclosurePage() {
  return (
    <TextPage title="How MOMM makes money" updated="December 28, 2026">
      <h2>Referral links</h2>
      <p>
        Some links to shops may become referral links. If you buy after using one, the shop may pay MOMM a commission. You
        don&rsquo;t pay more. We mark these links &ldquo;paid link&rdquo; where they appear. MOMM has no referral links today.
      </p>
      <h2>Ads</h2>
      <p>
        MOMM may show a small banner at the top of a page and one at the side. Ads are labeled, and we turn down ads that
        don&rsquo;t fit what MOMM stands for. MOMM has no ads today.
      </p>
      <h2>What money never changes</h2>
      <ul>
        <li>A product&rsquo;s labels, or what we say about how they were checked.</li>
        <li>Where a product appears in your results.</li>
        <li>Whether we correct a mistake.</li>
      </ul>
      <p>
        Questions? <Link href="/contact">Contact us</Link>.
      </p>
    </TextPage>
  )
}
