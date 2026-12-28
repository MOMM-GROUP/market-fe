import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Award } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { FavoriteButton } from "@/components/favorite-button"
import { WhereToBuySection } from "@/components/where-to-buy-section"
import { ProductImageGallery } from "@/components/product-image-gallery"

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  try {
    const { data: product, error } = await supabase
      .from("products")
      .select(`
        *,
        vendors (business_name, is_verified, business_description),
        categories (name, slug)
      `)
      .eq("id", id)
      .eq("is_active", true)
      .single()

    if (error || !product) {
      notFound()
    }

    // Parse images JSON field (it's stored as JSON in your DB)
    const productImages = product.images || []
    const allImages = [
      product.featured_image_url,
      ...productImages.map((img: any) => typeof img === 'string' ? img : img.src)
    ].filter(Boolean)

    const hasDiscount = product.compare_at_price && product.compare_at_price > product.price
    const discountPercent = hasDiscount
      ? Math.round(((product.compare_at_price - product.price) / product.compare_at_price) * 100)
      : 0

    // const productImages = product.featured_image_url ? [product.featured_image_url] : []

    return (
      <div className="min-h-screen bg-background">
        <div className="center-content py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Replace your image section with the v0-generated gallery */}
            <ProductImageGallery 
              images={allImages}
              productName={product.name}
              hasDiscount={hasDiscount}
              discountPercent={discountPercent}
            />

            {/* Product Info */}
            <div className="space-y-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Link
                    href={`/vendors/${product.vendor_id}`}
                    className="text-sm text-muted-foreground hover:text-primary"
                  >
                    {product.vendors?.business_name}
                  </Link>
                  {product.vendors?.is_verified && (
                    <Badge variant="secondary" className="text-xs">
                      Verified
                    </Badge>
                  )}
                </div>
                <h1 className="text-3xl font-bold mb-4">{product.name}</h1>

                <div className="flex items-center gap-2 mb-4">
                  <span className="text-3xl font-bold">${product.price}</span>
                  {hasDiscount && (
                    <span className="text-xl text-muted-foreground line-through">${product.compare_at_price}</span>
                  )}
                </div>

                <div className="flex gap-3 mb-6">
                  <div className="flex-1">
                    <WhereToBuySection productId={product.id} />
                  </div>
                  <FavoriteButton productId={product.id} size="lg" />
                </div>

              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* Product Description */}
              <Card>
                <CardHeader>
                  <CardTitle>Product Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <div
                    className="text-muted-foreground prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: product.description || "" }}
                  />
                </CardContent>
              </Card>

            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Vendor Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="h-5 w-5" />
                    About {product.vendors?.business_name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    {product.vendors?.business_description || "This company hasn't added a description yet."}
                  </p>
                  <Link href={`/vendors/${product.vendor_id}`}>
                    <Button variant="outline" size="sm" className="w-full bg-transparent">
                      View Vendor Profile
                    </Button>
                  </Link>
                </CardContent>
              </Card>

            </div>
          </div>
        </div>
      </div>
    )
  } catch (error) {
    console.error("[v0] ProductDetailPage: Unexpected error:", error)
    notFound()
  }
}
