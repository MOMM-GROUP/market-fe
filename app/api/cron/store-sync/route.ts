import { createHash, timingSafeEqual } from "node:crypto"
import { type NextRequest, NextResponse } from "next/server"
import { adminDb } from "@/lib/store-connect/server"
import { syncStore } from "@/lib/store-connect/sync"

export const maxDuration = 300

const BATCH = 10
const REFRESH_AFTER_MS = 20 * 60 * 60 * 1000

const digest = (value: string) => createHash("sha256").update(value).digest()

/** Refreshes the stores that have waited longest. Call it hourly; each store is read about once a day. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const given = request.headers.get("authorization") ?? ""
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const db = adminDb()
  const cutoff = new Date(Date.now() - REFRESH_AFTER_MS).toISOString()
  const { data, error } = await db
    .from("store_connections")
    .select("id, kind, address, status, credentials")
    .in("status", ["ready", "connected", "error"])
    .or(`last_attempt_at.is.null,last_attempt_at.lt.${cutoff}`)
    .order("last_attempt_at", { ascending: true, nullsFirst: true })
    .limit(BATCH)
  if (error) throw error

  let failed = 0
  for (const connection of data) {
    if (!(await syncStore(db, connection)).ok) failed++
  }
  return NextResponse.json({ checked: data.length, failed })
}
