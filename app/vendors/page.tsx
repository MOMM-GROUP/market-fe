import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Sell with MOMM",
  description: "Connect your store so people looking for products that match their values can find yours.",
  alternates: { canonical: "https://www.momm.group/vendors" },
}

const STEPS = [
  {
    title: "Connect your store",
    text: "Paste your store's address. We bring in your products, so you don't type them in twice.",
  },
  {
    title: "We review your products",
    text: "A person looks at them before anything goes on MOMM. We may ask you for more detail.",
  },
  {
    title: "Shoppers buy from you",
    text: "MOMM sends people to your own site. You keep your checkout, your prices and your customers.",
  },
]

const STORES = [
  { title: "Shopify", text: "Paste your store's address. There's no app to install." },
  { title: "WooCommerce", text: "Paste your address, then approve read-only access in your own store." },
  {
    title: "Any other store",
    text: "Paste the link to your Google Shopping product feed, or a published Google Sheet of your products.",
  },
]

const PLANNED = [
  "Connecting Amazon and Etsy shops",
  "Showing certifications you're still working toward",
  "Numbers on how many people visit your products",
]

export default function VendorsPage() {
  return (
    <div>
      <section className="bg-teal-800 px-4 py-20 text-center text-white md:py-28">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-4xl font-bold text-balance md:text-6xl">Get found by people who care how things are made</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-teal-50">
            MOMM helps shoppers find products that match their values, then sends them to your store to buy.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <Button asChild size="lg" variant="secondary">
              <Link href="/vendor/register">Create a vendor account</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              <Link href="/vendor/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 md:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-3xl font-bold md:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ title, text }, index) => (
              <li key={title}>
                <span
                  className="flex size-10 items-center justify-center rounded-full bg-teal-100 font-semibold text-teal-900"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-teal-50 px-4 py-16 md:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-3xl font-bold md:text-4xl">Which stores you can connect</h2>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {STORES.map(({ title, text }) => (
              <li key={title}>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 py-16 md:py-20">
        <div className="mx-auto grid max-w-5xl gap-12 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">What we say about your products</h2>
            <p className="mt-4 text-muted-foreground">
              We show the difference between a label that comes with an outside audit and a claim that is your own word. You
              can&rsquo;t pay for a label or for a better spot in the results.
            </p>
            <Link href="/how-we-check" className="mt-4 inline-block text-teal-700 underline">
              How we check claims
            </Link>
          </div>
          <div>
            <h2 className="text-2xl font-bold">Planned, not ready yet</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-muted-foreground">
              {PLANNED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-t px-4 py-16 text-center">
        <h2 className="text-2xl font-bold">Not sure if MOMM fits?</h2>
        <p className="mt-2 text-muted-foreground">Tell us what you make and we&rsquo;ll get back to you.</p>
        <Button asChild variant="outline" className="mt-6 bg-transparent">
          <Link href="/contact">Contact us</Link>
        </Button>
      </section>
    </div>
  )
}
