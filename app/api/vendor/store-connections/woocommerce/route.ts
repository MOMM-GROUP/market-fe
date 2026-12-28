import { type NextRequest, NextResponse } from "next/server"
import { hashState, seal } from "@/lib/store-connect/secrets"
import { adminDb } from "@/lib/store-connect/server"

/** WooCommerce posts the store's read-only keys here after the owner approves. The one-time state proves who asked. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const { user_id: state, consumer_key: consumerKey, consumer_secret: consumerSecret } = body ?? {}
  if (![state, consumerKey, consumerSecret].every((value) => typeof value === "string" && value && value.length < 500)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 })
  }

  const db = adminDb()
  const stateHash = hashState(state)
  const { data: connection, error } = await db
    .from("store_connections")
    .select("id")
    .eq("state_hash", stateHash)
    .eq("status", "awaiting_store_approval")
    .gt("state_expires_at", new Date().toISOString())
    .maybeSingle()
  if (error) throw error
  if (!connection) return NextResponse.json({ error: "Unknown or expired request" }, { status: 404 })

  const { error: saveError } = await db
    .from("store_connections")
    .update({
      credentials: seal(JSON.stringify({ consumerKey, consumerSecret }), connection.id),
      status: "ready",
      state_hash: null,
      state_expires_at: null,
    })
    .eq("id", connection.id)
    .eq("state_hash", stateHash)
  if (saveError) throw saveError
  return NextResponse.json({ ok: true })
}
