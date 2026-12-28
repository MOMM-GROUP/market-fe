import { type NextRequest, NextResponse } from "next/server"
import { detectStore } from "@/lib/store-connect/detect"
import { safeGet } from "@/lib/store-connect/safe-get"
import { hashState, newState } from "@/lib/store-connect/secrets"
import { adminDb, CONNECTION_FIELDS, currentVendor } from "@/lib/store-connect/server"
import { StoreConnectError } from "@/lib/store-connect/types"
import { woocommerceApprovalUrl } from "@/lib/store-connect/woocommerce"

export const maxDuration = 60

const STATE_LIFETIME_MS = 60 * 60 * 1000
const MAX_CONNECTIONS = 10

export async function GET() {
  const vendor = await currentVendor()
  if (!vendor) return NextResponse.json({ error: "Please sign in as a vendor." }, { status: 401 })

  const { data, error } = await adminDb()
    .from("store_connections")
    .select(CONNECTION_FIELDS)
    .eq("vendor_id", vendor.id)
    .neq("status", "disconnected")
    .order("created_at")
  if (error) throw error
  return NextResponse.json({ connections: data })
}

export async function POST(request: NextRequest) {
  const vendor = await currentVendor()
  if (!vendor) return NextResponse.json({ error: "Please sign in as a vendor." }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (typeof body?.address !== "string" || !body.address.trim() || body.address.length > 2000) {
    return NextResponse.json({ error: "Please paste your store's address." }, { status: 400 })
  }
  if (body.permission !== true) {
    return NextResponse.json({ error: "Please confirm that we may show your products." }, { status: 400 })
  }

  try {
    const db = adminDb()
    const { count, error: countError } = await db
      .from("store_connections")
      .select("id", { count: "exact", head: true })
      .eq("vendor_id", vendor.id)
      .neq("status", "disconnected")
    if (countError) throw countError
    if ((count ?? 0) >= MAX_CONNECTIONS) throw new StoreConnectError("You've reached the limit of 10 connected stores.")

    const { kind, address } = await detectStore(safeGet, body.address)
    const state = kind === "woocommerce" ? newState() : null

    const { data: connection, error } = await db
      .from("store_connections")
      .upsert(
        {
          vendor_id: vendor.id,
          kind,
          address,
          status: state ? "awaiting_store_approval" : "ready",
          credentials: null,
          state_hash: state && hashState(state),
          state_expires_at: state && new Date(Date.now() + STATE_LIFETIME_MS).toISOString(),
          permission_given_at: new Date().toISOString(),
          last_error: null,
        },
        { onConflict: "vendor_id,address" },
      )
      .select(CONNECTION_FIELDS)
      .single()
    if (error) throw error

    const origin = process.env.SITE_URL ?? request.nextUrl.origin
    return NextResponse.json({
      connection,
      approvalUrl:
        state &&
        woocommerceApprovalUrl(address, {
          state,
          returnUrl: `${origin}/vendor/connect`,
          callbackUrl: `${origin}/api/vendor/store-connections/woocommerce`,
        }),
    })
  } catch (error) {
    if (error instanceof StoreConnectError) return NextResponse.json({ error: error.message }, { status: 422 })
    console.error("Connecting a store failed:", error)
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 })
  }
}
