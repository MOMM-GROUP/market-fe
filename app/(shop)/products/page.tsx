import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Shop your values - MOMM",
  description: "Tell us what matters most to you, then filter by material, ingredient, size, color and proof.",
  alternates: { canonical: "https://www.momm.group/products" },
}

export default function Page() {
  return (
    <div className="in doc">
      <h1>Shop by what you care about</h1>
      <p>Tell us what matters most to you, then filter by material, ingredient, size, color and proof.</p>
    </div>
  )
}
