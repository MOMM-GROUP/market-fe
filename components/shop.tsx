"use client"

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { isShopPage } from "@/lib/shop/pages"
import "@/lib/shop/shop.css"

type ShopApp = typeof import("@/lib/shop/app")

// Changing the address this way moves between shop pages without asking the server again.
const go = (path: string) => window.history.pushState(null, "", path)

/** Shows the shop. "children" is what the server sends, for search engines and until the shop has loaded. */
export function Shop({ children }: { children: ReactNode }) {
  const path = usePathname()
  const search = useSearchParams().toString()
  const place = useRef<HTMLDivElement>(null)
  const [app, setApp] = useState<ShopApp | null>(null)

  useEffect(() => {
    let left = false
    import("@/lib/shop/app").then((loaded) => {
      if (left) return
      loaded.onNavigate(go)
      place.current?.append(loaded.root)
      setApp(loaded)
    })
    return () => {
      left = true
    }
  }, [])

  useEffect(() => {
    app?.route(path, search)
  }, [app, path, search])

  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = (e.target as Element).closest("a")
    if (!link || link.target || link.origin !== location.origin || !isShopPage(link.pathname)) return
    e.preventDefault()
    go(link.pathname + link.search)
  }

  return (
    <>
      <div ref={place} onClick={onClick} />
      {!app && <div className="shopapp">{children}</div>}
    </>
  )
}
