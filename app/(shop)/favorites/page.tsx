import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Favorites - MOMM",
  description: "The products you saved in this browser.",
  alternates: { canonical: "https://www.momm.group/favorites" },
  robots: { index: false },
}

export default function Page() {
  return (
    <div className="in doc">
      <h1>Favorites</h1>
      <p>The products you saved in this browser.</p>
    </div>
  )
}
