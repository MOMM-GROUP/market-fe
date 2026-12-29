import Link from "next/link"
import { notFound } from "next/navigation"
import { AdminSidebar } from "@/components/admin-sidebar"
import { isStoreAdmin } from "@/lib/store-connect/admin"
import { adminDb } from "@/lib/store-connect/server"

export const metadata = { title: "Vendor stores" }

export default async function VendorStoresPage() {
  if (!(await isStoreAdmin())) notFound()

  const { data: stores, error } = await adminDb()
    .from("store_connections")
    .select("id, address, vendors(business_name), store_products(count)")
    .in("status", ["ready", "connected", "error"])
    .eq("store_products.review_status", "awaiting_review")
    .is("store_products.removed_at", null)
    .order("created_at", { ascending: false })
  if (error) throw error

  const rows = (stores as any[]).map((store) => ({ ...store, waiting: store.store_products[0]?.count ?? 0 }))
  rows.sort((a, b) => b.waiting - a.waiting)

  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar />
      <main className="flex-1 p-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <div>
            <h1 className="text-3xl font-bold">Vendor stores</h1>
            <p className="mt-1 text-muted-foreground">Pick a store to review its products.</p>
          </div>
          {rows.length === 0 ? (
            <p className="rounded-lg border p-8 text-center text-muted-foreground">No vendor has connected a store yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {rows.map((store) => (
                <li key={store.id}>
                  <Link
                    href={`/admin/store-products/${store.id}`}
                    className="flex items-center justify-between gap-4 p-4 hover:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{store.vendors?.business_name}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {store.address.replace(/^https:\/\//, "")}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm">
                      {store.waiting ? `${store.waiting.toLocaleString()} waiting` : "Nothing waiting"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}
