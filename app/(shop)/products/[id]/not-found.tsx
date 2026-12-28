import Link from "next/link"

export default function NotFound() {
  return (
    <div className="in doc">
      <h1>This product is no longer listed</h1>
      <p>It may have sold out for good, or the brand may have changed it.</p>
      <p>
        <Link href="/products">See all products</Link>
      </p>
    </div>
  )
}
