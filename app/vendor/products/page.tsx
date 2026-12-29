import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { adminDb, currentVendor } from "@/lib/store-connect/server"

export const metadata: Metadata = { title: "Your products - MOMM" }

const PAGE_SIZE = 50
const STATUS: Record<string, string> = {
  awaiting_review: "Being reviewed",
  approved: "Approved",
  rejected: "Not accepted",
}

export default async function VendorProductsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const vendor = await currentVendor()
  if (!vendor) redirect("/vendor/login")
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1)

  const { data, error } = await adminDb()
    .from("store_products")
    .select("id, name, url, price, currency, review_status, store_connections!inner(vendor_id)")
    .eq("store_connections.vendor_id", vendor.id)
    .is("removed_at", null)
    .order("name")
    .order("id")
    // One extra row tells us whether there is another page.
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  if (error) throw error
  const products = data.slice(0, PAGE_SIZE)

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Your products</h1>
            <p className="mt-1 text-muted-foreground">To change a product, edit it in your own store.</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/vendor/connect">Manage your store</Link>
          </Button>
        </div>

        {products.length === 0 ? (
          <p className="rounded-lg border p-8 text-center text-muted-foreground">
            {page > 1 ? "No more products." : "No products yet. Connect your store to bring them in."}
          </p>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="whitespace-normal">
                      <a href={product.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        {product.name}
                      </a>
                    </TableCell>
                    <TableCell>{product.price === null ? "" : `${product.price} ${product.currency ?? ""}`}</TableCell>
                    <TableCell>{STATUS[product.review_status]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex gap-4 text-sm">
          {page > 1 && (
            <Link href={`?page=${page - 1}`} className="underline">
              Previous
            </Link>
          )}
          {data.length > PAGE_SIZE && (
            <Link href={`?page=${page + 1}`} className="underline">
              Next
            </Link>
          )}
        </div>
      </div>
    </main>
  )
}
