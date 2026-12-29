import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Which labels are actually audited - MOMM",
  description: "Which product labels come with an outside audit, and which are the brand’s own word.",
  alternates: { canonical: "https://www.momm.group/labels" },
}

export default function Page() {
  return (
    <div className="in doc">
      <h1>Which labels are actually audited</h1>
      <p>Which product labels come with an outside audit, and which are the brand’s own word.</p>
    </div>
  )
}
