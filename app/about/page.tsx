import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = {
  title: "About MOMM",
  description: "MOMM helps people find products that fit their values, and shows what is behind each claim.",
  alternates: { canonical: "https://www.momm.group/about" },
}

export default function AboutPage() {
  return (
    <TextPage title="About MOMM" intro="MOMM helps you find products that fit your values, and shows you what is behind each claim.">
      <h2>What you can do here</h2>
      <ul>
        <li>Search products by what matters to you, such as materials, ingredients, how workers are treated or who owns the company.</li>
        <li>See which labels involve an outside audit and which are the brand&rsquo;s own word.</li>
        <li>Buy from the brand or shop that sells the product. MOMM doesn&rsquo;t take payments or ship orders.</li>
      </ul>
      <h2>How we choose what to say</h2>
      <p>
        We show a certification only when we can match it to a certification list, and we say how old that list is. When a
        brand makes a claim we haven&rsquo;t checked, we say so. When we don&rsquo;t know, we say that too. Read{" "}
        <Link href="/how-we-check">how we check claims</Link>.
      </p>
      <h2>How MOMM makes money</h2>
      <p>
        MOMM plans to earn money from a small number of ads and from referral links. Neither changes a product&rsquo;s labels
        or its place in your results. Read <Link href="/disclosure">how we make money</Link>.
      </p>
      <h2>Get in touch</h2>
      <p>
        Found a mistake, or want your brand&rsquo;s listing corrected or removed? <Link href="/contact">Contact us</Link>.
      </p>
    </TextPage>
  )
}
