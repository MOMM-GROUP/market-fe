import Link from "next/link"
import { notFound } from "next/navigation"
import { AdminSidebar } from "@/components/admin-sidebar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { isStoreAdmin } from "@/lib/store-connect/admin"
import { emailMatchesStore } from "@/lib/store-connect/ownership"
import { adminDb } from "@/lib/store-connect/server"
import { reviewProducts } from "../actions"

export const metadata = { title: "Review products" }

const PAGE_SIZE = 50
const TABS = [
  { status: "awaiting_review", label: "Waiting" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
]

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ status?: string; page?: string }>
}

export default async function ReviewStorePage({ params, searchParams }: Props) {
  if (!(await isStoreAdmin())) notFound()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const query = await searchParams
  const status = TABS.find((tab) => tab.status === query.status)?.status ?? TABS[0].status
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1)

  const db = adminDb()
  const { data: store, error: storeError } = await db
    .from("store_connections")
    .select("id, address, vendors(business_name, user_id)")
    .eq("id", id)
    .neq("status", "disconnected")
    .maybeSingle<{ id: string; address: string; vendors: { business_name: string; user_id: string } }>()
  if (storeError) throw storeError
  if (!store) notFound()

  const { data: account } = await db.auth.admin.getUserById(store.vendors.user_id)
  const email = account.user?.email_confirmed_at ? account.user.email : null

  const { data: products, count, error } = await db
    .from("store_products")
    .select("id, name, url, brand, product_type, price, currency, description, images", { count: "exact" })
    .eq("connection_id", id)
    .eq("review_status", status)
    .is("removed_at", null)
    .order("name")
    .order("id")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  // Asking for a page past the end is not a failure; it just has no products.
  if (error && error.code !== "PGRST103") throw error
  const items = products ?? []
  const total = count ?? items.length
  const link = (next: number) => `?status=${status}&page=${next}`

  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar />
      <main className="flex-1 p-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="space-y-1">
            <Link href="/admin/store-products" className="text-sm text-muted-foreground hover:underline">
              All vendor stores
            </Link>
            <h1 className="text-3xl font-bold">{store.vendors.business_name}</h1>
            <a href={store.address} target="_blank" rel="noopener noreferrer" className="break-all text-sm underline">
              {store.address.replace(/^https:\/\//, "")}
            </a>
          </div>

          <p
            className={cn(
              "rounded-lg border p-4 text-sm",
              !emailMatchesStore(email, store.address) && "border-amber-500 bg-amber-50 text-amber-950",
            )}
          >
            {emailMatchesStore(email, store.address)
              ? `The vendor signs in with ${email}, which matches this store.`
              : `We can't tell if this vendor owns this store. They sign in with ${email ?? "an unconfirmed email"}. Check with them before you approve.`}
          </p>

          <nav className="flex gap-2" aria-label="Filter by decision">
            {TABS.map((tab) => (
              <Button key={tab.status} asChild size="sm" variant={tab.status === status ? "default" : "outline"}>
                <Link href={`?status=${tab.status}`} aria-current={tab.status === status ? "page" : undefined}>
                  {tab.label}
                </Link>
              </Button>
            ))}
          </nav>

          {items.length === 0 ? (
            <p className="rounded-lg border p-8 text-center text-muted-foreground">No products here.</p>
          ) : (
            // The key clears the ticks when the list changes.
            <form key={`${status}-${page}-${items[0].id}`} action={reviewProducts.bind(null, id)} className="space-y-4">
              <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-b bg-background py-3">
                {status !== "approved" && (
                  <Button type="submit" name="decision" value="approved" size="sm">
                    Approve ticked
                  </Button>
                )}
                {status !== "rejected" && (
                  <Button type="submit" name="decision" value="rejected" size="sm" variant="outline">
                    Reject ticked
                  </Button>
                )}
                {status === "awaiting_review" && (
                  <Button type="submit" name="decision" value="approve_all" size="sm" variant="outline">
                    Approve all waiting from this store
                  </Button>
                )}
              </div>
              <ul className="divide-y rounded-lg border">
                {items.map((product) => (
                  <li key={product.id} className="flex items-start gap-4 p-4">
                    <input
                      type="checkbox"
                      name="product"
                      value={product.id}
                      id={product.id}
                      className="mt-1 size-5 shrink-0 accent-primary"
                    />
                    <label htmlFor={product.id} className="flex min-w-0 flex-1 cursor-pointer gap-4">
                      {product.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.images[0]}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="size-20 shrink-0 rounded-md bg-muted object-cover"
                        />
                      ) : (
                        <span className="flex size-20 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                          No photo
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block font-medium">{product.name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {[
                            product.brand,
                            product.product_type,
                            product.price !== null && `${product.price} ${product.currency ?? ""}`.trim(),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span className="mt-1 line-clamp-2 text-sm">{product.description}</span>
                      </span>
                    </label>
                    <a
                      href={product.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="shrink-0 text-sm underline"
                    >
                      Open
                    </a>
                  </li>
                ))}
              </ul>
            </form>
          )}

          <div className="flex items-center gap-4 text-sm">
            {page > 1 && (
              <Link href={link(page - 1)} className="underline">
                Previous
              </Link>
            )}
            {total > page * PAGE_SIZE && (
              <Link href={link(page + 1)} className="underline">
                Next
              </Link>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
