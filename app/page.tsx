import type { Metadata } from "next"
import Link from "next/link"
import { Factory, FlaskConical, HeartHandshake, Leaf, Recycle, Store } from "lucide-react"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "MOMM - Shop your values",
  description:
    "Find products by materials, ingredients, how workers are treated and who owns the company, and see what is behind each claim.",
  alternates: { canonical: "https://www.momm.group" },
}

const VALUES = [
  { icon: Leaf, title: "Materials", text: "Filter for cotton, linen, bamboo or whatever you want to wear and live with." },
  { icon: FlaskConical, title: "Ingredients", text: "Leave out what you avoid, such as gluten in food or fragrance in skin care." },
  { icon: HeartHandshake, title: "People and animals", text: "Look for ethical labor, vegan products and brands that don’t test on animals." },
  { icon: Factory, title: "Where it’s made", text: "See where a product is made when the brand says so." },
  { icon: Store, title: "Who owns it", text: "Find companies that say they are women-owned, family-owned and more." },
  { icon: Recycle, title: "Waste", text: "Find refills, and packaging that can be recycled." },
]

const PROOF = [
  { mark: "bg-green-600", title: "Audited", text: "Someone outside the company inspects or tests it." },
  { mark: "bg-amber-500", title: "Checked", text: "The group that gives out the label reviews it." },
  { mark: "bg-red-600", title: "The brand’s word", text: "The brand says so, and we haven’t seen outside proof." },
]

export default function HomePage() {
  return (
    <div className="bg-background">
      <section className="bg-slate-900 px-4 py-24 text-center text-white md:py-32">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-5xl font-bold text-balance md:text-7xl">Shop your values</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-200 md:text-xl">
            Tell MOMM what matters to you. We&rsquo;ll show you products that fit, and what&rsquo;s behind each claim.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Button asChild size="lg" className="bg-teal-600 px-8 text-lg hover:bg-teal-700">
              <Link href="/products">Browse products</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white bg-transparent px-8 text-lg text-white hover:bg-white/10 hover:text-white">
              <Link href="/how-we-check">How we check claims</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold text-balance md:text-4xl">Search by what matters to you</h2>
          <ul className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {VALUES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-1 h-6 w-6 shrink-0 text-teal-700" aria-hidden="true" />
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-teal-50 px-4 py-16 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold text-balance md:text-4xl">Not every label means the same thing</h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
            Some labels come with an outside audit. Others are a promise. MOMM marks the difference.
          </p>
          <ul className="mx-auto mt-10 grid max-w-4xl gap-8 md:grid-cols-3">
            {PROOF.map(({ mark, title, text }) => (
              <li key={title}>
                <span className={`block h-2 w-12 rounded-full ${mark}`} aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 py-16 text-center md:py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold text-balance md:text-4xl">Do you make something people should know about?</h2>
          <p className="mt-4 text-muted-foreground">
            Connect your store so your products can be reviewed for MOMM. Shoppers buy from you, on your own site.
          </p>
          <Button asChild size="lg" variant="outline" className="mt-8 bg-transparent">
            <Link href="/vendors">Sell with us</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
