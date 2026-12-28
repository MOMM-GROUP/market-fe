import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { catalogProduct } from "@/lib/shop/catalog"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const product = await catalogProduct(id)
  if (!product) return { title: "No longer listed - MOMM", robots: { index: false } }
  const { name, brand, images } = product
  const description = `See what ${name}${brand ? ` by ${brand}` : ""} is made of, where it comes from and what is behind each claim.`
  return {
    title: `${name} - MOMM`,
    description,
    alternates: { canonical: `https://www.momm.group/products/${id}` },
    openGraph: { title: name, description, images: images.slice(0, 1) },
  }
}

export default async function ProductPage({ params }: Props) {
  const product = await catalogProduct((await params).id)
  if (!product) notFound()

  return (
    <div className="in doc">
      <p className="mu">{product.brand}</p>
      <h1>{product.name}</h1>
    </div>
  )
}
