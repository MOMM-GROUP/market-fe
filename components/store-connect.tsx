"use client"

import { type FormEvent, useCallback, useEffect, useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface Connection {
  id: string
  kind: "shopify_link" | "woocommerce" | "feed"
  address: string
  status: "awaiting_store_approval" | "ready" | "connected" | "error"
  product_count: number
  last_synced_at: string | null
  last_error: string | null
}

const KIND_NAMES = { shopify_link: "Shopify", woocommerce: "WooCommerce", feed: "Product feed" }
const API = "/api/vendor/store-connections"

async function send(url: string, options?: RequestInit) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Please try again.")
  return data
}

function statusText(connection: Connection) {
  if (connection.status === "awaiting_store_approval") {
    return "Waiting for you to approve access in your store. Paste the address again to reopen that page."
  }
  if (connection.status === "ready") return "Connected. Your products are next."
  if (connection.status === "error") return connection.last_error
  const when = connection.last_synced_at ? new Date(connection.last_synced_at).toLocaleString() : ""
  const noun = connection.product_count === 1 ? "product" : "products"
  return `${connection.product_count.toLocaleString()} ${noun}. Last checked ${when}.`
}

export function StoreConnect() {
  const [connections, setConnections] = useState<Connection[]>([])
  const [address, setAddress] = useState("")
  const [permission, setPermission] = useState(false)
  const [busy, setBusy] = useState<string | null>("load")
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { connections } = await send(API)
    setConnections(connections)
    return connections as Connection[]
  }, [])

  const run = useCallback(
    async (label: string, action: () => Promise<unknown>) => {
      setBusy(label)
      setError(null)
      try {
        await action()
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : "Something went wrong. Please try again.")
      }
      await load().catch(() => {})
      setBusy(null)
    },
    [load],
  )

  useEffect(() => {
    run("load", async () => {
      // A WooCommerce store comes back here approved but with no products read yet.
      for (const connection of await load()) {
        if (connection.status === "ready") {
          setBusy(connection.id)
          await send(`${API}/${connection.id}`, { method: "POST" })
        }
      }
    })
  }, [load, run])

  const connect = (event: FormEvent) => {
    event.preventDefault()
    run("connect", async () => {
      const { connection, approvalUrl } = await send(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, permission }),
      })
      if (approvalUrl) {
        window.location.assign(approvalUrl)
        return
      }
      setAddress("")
      await load()
      setBusy(connection.id)
      await send(`${API}/${connection.id}`, { method: "POST" })
    })
  }

  return (
    <>
      <Card>
        <CardContent>
          <form onSubmit={connect} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="store-address">Your store&apos;s address</Label>
              <Input
                id="store-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="yourstore.com"
                autoComplete="url"
                required
              />
              <p className="text-sm text-muted-foreground">
                Works with Shopify and WooCommerce. For any other store, paste your Google Shopping product feed link.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox
                id="store-permission"
                checked={permission}
                onCheckedChange={(checked) => setPermission(checked === true)}
              />
              <Label htmlFor="store-permission" className="font-normal leading-snug">
                I&apos;m allowed to share this store&apos;s products, and MOMM may show their details and photos.
              </Label>
            </div>
            <Button type="submit" disabled={busy !== null || !permission}>
              {busy === "connect" ? "Looking at your store…" : "Connect store"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {connections.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your stores</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {connections.map((connection) => (
              <div key={connection.id} className="space-y-3 rounded-lg border p-4">
                <div>
                  <p className="break-all font-medium">{connection.address.replace(/^https:\/\//, "")}</p>
                  <p className="text-sm text-muted-foreground">{KIND_NAMES[connection.kind]}</p>
                  <p className="mt-1 text-sm" aria-live="polite">
                    {busy === connection.id ? "Bringing in your products…" : statusText(connection)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {connection.status !== "awaiting_store_approval" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy !== null}
                      onClick={() => run(connection.id, () => send(`${API}/${connection.id}`, { method: "POST" }))}
                    >
                      Check now
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => run("disconnect", () => send(`${API}/${connection.id}`, { method: "DELETE" }))}
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">New products appear on MOMM after we review them.</p>
          </CardContent>
        </Card>
      )}
    </>
  )
}
