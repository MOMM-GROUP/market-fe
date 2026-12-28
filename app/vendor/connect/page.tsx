import { redirect } from "next/navigation"
import { StoreConnect } from "@/components/store-connect"
import { currentVendor } from "@/lib/store-connect/server"

export const metadata = { title: "Connect your store" }

export default async function ConnectStorePage() {
  const vendor = await currentVendor()
  if (!vendor) redirect("/vendor/login")

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Connect your store</h1>
          <p className="mt-2 text-muted-foreground">
            Paste your store&apos;s address once. We bring in your products and check for changes every day, so you
            don&apos;t have to manage listings here.
          </p>
        </div>
        <StoreConnect />
      </div>
    </main>
  )
}
