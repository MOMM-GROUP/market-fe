"use client"

import { BarChart3, Package, Users, Settings, Store } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MENU } from "@/lib/shop/rules"
import { isShopPage } from "@/lib/shop/pages"
import type { UserProfile } from "@/lib/types"

const GROUPS = MENU.map(([name]) => name as string)
const LINK = "whitespace-nowrap px-3.5 py-3 text-[15px] font-medium hover:text-primary"

export function CategoryNav({ user }: { user: UserProfile | null }) {
  const path = usePathname()

  if (user?.role === "vendor") {
    return (
      <div className="sticky top-16 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-40">
        <nav className="flex h-12 items-center justify-center">
          <div className="flex items-center space-x-8">
            <Link
              href="/vendor"
              className="flex items-center space-x-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors py-3"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
            <Link
              href="/vendor/products"
              className="flex items-center space-x-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors py-3"
            >
              <Package className="h-4 w-4" />
              <span>Products</span>
            </Link>
            <Link
              href="/vendor/orders"
              className="flex items-center space-x-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors py-3"
            >
              <Package className="h-4 w-4" />
              <span>Orders</span>
            </Link>
            <Link
              href="/vendor/team"
              className="flex items-center space-x-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors py-3"
            >
              <Users className="h-4 w-4" />
              <span>Team</span>
            </Link>
            <Link
              href="/vendor/settings"
              className="flex items-center space-x-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors py-3"
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </Link>
            <Link
              href={`/vendors/${user.id}`}
              className="flex items-center space-x-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors py-3"
            >
              <Store className="h-4 w-4" />
              <span>View Storefront</span>
            </Link>
          </div>
        </nav>
      </div>
    )
  }

  // The shop draws this same menu itself, with only the categories that have products.
  if (isShopPage(path)) return null

  return (
    <nav aria-label="Categories" className="sticky top-[65px] z-40 border-b bg-background">
      <div className="mx-auto flex w-max max-w-full overflow-x-auto px-2 [scrollbar-width:none]">
        <Link href="/products?shop" className={LINK}>
          All
        </Link>
        {GROUPS.map((name) => (
          <Link key={name} href={`/products?category=${encodeURIComponent(name)}`} className={LINK}>
            {name}
          </Link>
        ))}
      </div>
    </nav>
  )
}
