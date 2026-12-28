"use server"

import { revalidatePath } from "next/cache"
import { isStoreAdmin } from "@/lib/store-connect/admin"
import { adminDb } from "@/lib/store-connect/server"

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Saves a decision for the ticked products, or for every waiting product when the "all" button is used. */
export async function reviewProducts(storeId: string, form: FormData) {
  if (!(await isStoreAdmin())) throw new Error("Not allowed")
  const decision = String(form.get("decision"))
  if (!UUID.test(storeId)) throw new Error("Unknown store")

  let query = adminDb()
    .from("store_products")
    .update({ review_status: decision === "rejected" ? "rejected" : "approved" })
    .eq("connection_id", storeId)
    .is("removed_at", null)

  if (decision === "approve_all") {
    query = query.eq("review_status", "awaiting_review")
  } else if (decision === "approved" || decision === "rejected") {
    const ids = form.getAll("product").map(String).filter((id) => UUID.test(id))
    if (ids.length === 0) return
    query = query.in("id", ids)
  } else {
    throw new Error("Unknown decision")
  }

  const { error } = await query
  if (error) throw error
  revalidatePath("/admin/store-products", "layout")
}
