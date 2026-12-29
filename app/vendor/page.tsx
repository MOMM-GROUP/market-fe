import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { countVendorProducts, currentVendor } from "@/lib/store-connect/server"

export const metadata: Metadata = { title: "Vendor dashboard - MOMM" }

export default async function VendorDashboard() {
  const vendor = await currentVendor()
  if (!vendor) redirect("/vendor/login")
  const counts = await countVendorProducts(vendor.id)
  const total = counts.awaiting_review + counts.approved + counts.rejected

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <h1 className="text-3xl font-bold">{vendor.business_name}</h1>
          <p className="mt-1 text-muted-foreground">
            {total
              ? "Your products come from your connected store."
              : "Start by connecting your store. We'll bring in your products and review them."}
          </p>
        </div>

        {total > 0 && (
          <dl className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Being reviewed", value: counts.awaiting_review },
              { label: "Approved", value: counts.approved },
              { label: "Not accepted", value: counts.rejected },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-lg border p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-2xl font-bold">{value.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/vendor/connect">{total ? "Manage your store" : "Connect your store"}</Link>
          </Button>
          {total > 0 && (
            <Button asChild variant="outline">
              <Link href="/vendor/products">See your products</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/vendor/help">Help</Link>
          </Button>
        </div>
      </div>
    </main>
  )
}
