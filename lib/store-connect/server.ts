import "server-only"
import { createClient as createAdminClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"

/** Skips the database's row rules, so every query made with it must filter by vendor itself. */
export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set")
  return createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function currentVendor(): Promise<{ id: string; business_name: string } | null> {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return null
  const { data, error } = await adminDb()
    .from("vendors")
    .select("id, business_name")
    .eq("user_id", auth.user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

/** What a vendor may see about a connection. Never add credentials or state_hash. */
export const CONNECTION_FIELDS = "id, kind, address, status, product_count, last_synced_at, last_error"
