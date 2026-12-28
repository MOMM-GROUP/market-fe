import type React from "react"
import type { Metadata } from "next"
import { Inter, JetBrains_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { Suspense } from "react"

// --- IMPORTS ---
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { CategoryNav } from "@/components/category-nav"
import { createClient } from "@/lib/supabase/server"
import { Providers } from "./providers"
import type { ServerSession } from "@/lib/types"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
})

export const metadata: Metadata = {
  title: "MOMM - Shop your values",
  description:
    "Find products by materials, ingredients, how workers are treated and who owns the company, and see what is behind each claim.",
}

// --- SERVER-SIDE DATA FETCHING FUNCTION ---
async function getSession() {
  const supabase = await createClient()
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  let session: ServerSession | null = null

  if (authUser) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, role, first_name, last_name, phone, address, city, state, zip_code, created_at")
      .eq("id", authUser.id)
      .single()

    if (profile) {
      session = {
        user: authUser,
        profile: { ...profile, email: authUser.email! },
      }
    }
  }

  return session
}

// --- THE ROOT LAYOUT COMPONENT ---
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const user = await getSession()

  return (
    <html lang="en">
      <body className={`font-sans ${inter.variable} ${jetbrainsMono.variable}`}>
        {/* {(process.env.NODE_ENV === "development" || process.env.VERCEL_ENV === "preview") && (
          // eslint-disable-next-line @next/next/no-sync-scripts
          <script
            data-recording-token={process.env.METICULOUS_DATA_RECORDING_TOKEN}
            data-is-production-environment="false"
            src="https://snippet.meticulous.ai/v1/meticulous.js"
          />
        )} */}
        <Providers serverSession={user}>
          <div className="min-h-screen flex flex-col">
            <Suspense fallback={<div>Loading...</div>}>
              <Navbar />
              <CategoryNav user={user ? user.profile : null} />
              <main className="flex-1">{children}</main>
              <Footer />
            </Suspense>
          </div>
        </Providers>
        <Analytics />
      </body>
    </html>
  )
}
