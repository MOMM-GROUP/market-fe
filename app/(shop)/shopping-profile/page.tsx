import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "My shopping profile - MOMM",
  description: "Rules that only apply where they matter to you, like no gluten in food but not in makeup.",
  alternates: { canonical: "https://www.momm.group/shopping-profile" },
  robots: { index: false },
}

export default function Page() {
  return (
    <div className="in doc">
      <h1>My shopping profile</h1>
      <p>Rules that only apply where they matter to you, like no gluten in food but not in makeup.</p>
    </div>
  )
}
