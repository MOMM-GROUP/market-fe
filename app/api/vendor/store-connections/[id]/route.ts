import { type NextRequest, NextResponse } from "next/server"
import { adminDb, currentVendor } from "@/lib/store-connect/server"
import { syncStore } from "@/lib/store-connect/sync"

export const maxDuration = 300

const MIN_GAP_MS = 60_000

type Context = { params: Promise<{ id: string }> }

async function ownConnection(context: Context) {
  const vendor = await currentVendor()
  if (!vendor) return null
  const { id } = await context.params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await adminDb()
    .from("store_connections")
    .select("id, kind, address, status, credentials, last_attempt_at")
    .eq("id", id)
    .eq("vendor_id", vendor.id)
    .neq("status", "disconnected")
    .maybeSingle()
  if (error) throw error
  return data
}

/** Refreshes the products now. */
export async function POST(_request: NextRequest, context: Context) {
  const connection = await ownConnection(context)
  if (!connection) return NextResponse.json({ error: "Store not found." }, { status: 404 })
  if (connection.status === "awaiting_store_approval") {
    return NextResponse.json({ error: "Please approve access in your store first." }, { status: 409 })
  }
  const lastAttempt = connection.last_attempt_at ? Date.parse(connection.last_attempt_at) : 0
  if (connection.status !== "ready" && Date.now() - lastAttempt < MIN_GAP_MS) {
    return NextResponse.json({ error: "We just checked. Please wait a minute." }, { status: 429 })
  }
  const result = await syncStore(adminDb(), connection)
  return result.ok
    ? NextResponse.json({ count: result.count })
    : NextResponse.json({ error: result.message }, { status: 422 })
}

/** Disconnects the store, forgets its keys and takes its products down. */
export async function DELETE(_request: NextRequest, context: Context) {
  const connection = await ownConnection(context)
  if (!connection) return NextResponse.json({ error: "Store not found." }, { status: 404 })
  const db = adminDb()
  const { error } = await db
    .from("store_connections")
    .update({ status: "disconnected", credentials: null, state_hash: null, product_count: 0 })
    .eq("id", connection.id)
  if (error) throw error
  const { error: productsError } = await db
    .from("store_products")
    .update({ removed_at: new Date().toISOString() })
    .eq("connection_id", connection.id)
    .is("removed_at", null)
  if (productsError) throw productsError
  return NextResponse.json({ ok: true })
}
