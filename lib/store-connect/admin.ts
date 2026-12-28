import "server-only"
import { createClient } from "@/lib/supabase/server"

/** True for the people listed in ADMIN_USER_IDS (comma-separated Supabase user ids). */
export async function isStoreAdmin(): Promise<boolean> {
  const admins = (process.env.ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  return Boolean(data.user && admins.includes(data.user.id))
}
