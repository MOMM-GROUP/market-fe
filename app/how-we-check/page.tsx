import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = {
  title: "How we check claims - MOMM",
  description: "What the labels on MOMM mean, where they come from and what they don't tell you.",
  alternates: { canonical: "https://www.momm.group/how-we-check" },
}

export default function HowWeCheckPage() {
  return (
    <TextPage title="How we check claims" intro="Labels aren't all equal. Some mean an outside auditor visited. Others mean the brand said so.">
      <h2>Three kinds of proof</h2>
      <ul>
        <li><strong>Audited by someone outside the company.</strong> An independent certifier inspects or tests, then repeats it on a schedule.</li>
        <li><strong>Checked by the group that gives out the label.</strong> Someone reviews paperwork, usually without a visit.</li>
        <li><strong>The brand&rsquo;s own word.</strong> The brand or seller says it, and we haven&rsquo;t seen outside proof.</li>
      </ul>
      <p>
        <Link href="/labels">See which labels are actually audited</Link>
      </p>
      <h2>Company labels and product labels</h2>
      <p>
        A certification can cover a whole company or a single product. We say which. A certified shop doesn&rsquo;t make every
        product it sells certified, so we don&rsquo;t show the shop&rsquo;s certification on other makers&rsquo; products.
      </p>
      <h2>What we can miss</h2>
      <p>
        We match brands and products to certification lists, and lists go out of date. Certifications end, and recipes change.
        Check the package, or the certifier&rsquo;s own site, before you rely on a label for an allergy or a health condition.
      </p>
      <p>
        See something wrong? <Link href="/contact">Tell us</Link> and we&rsquo;ll look into it.
      </p>
    </TextPage>
  )
}
