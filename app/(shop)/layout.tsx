import { Suspense, type ReactNode } from "react"
import { Shop } from "@/components/shop"
import { catalogInfo } from "@/lib/shop/catalog"

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const info = await catalogInfo()

  return (
    <>
      {info?.private && (
        <p className="bg-secondary px-4 py-2 text-center text-sm font-medium text-[#2a0808]">
          Private preview. These products haven&rsquo;t all been reviewed yet.
        </p>
      )}
      <Suspense>
        <Shop>{children}</Shop>
      </Suspense>
    </>
  )
}
