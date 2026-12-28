import type React from "react"

// Plain reading layout shared by the about and policy pages.
export function TextPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string
  intro?: string
  updated?: string
  children: React.ReactNode
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 md:py-16">
      <h1 className="text-4xl font-bold text-balance">{title}</h1>
      {updated && <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>}
      {intro && <p className="mt-4 text-lg text-muted-foreground">{intro}</p>}
      <div className="mt-8 space-y-4 leading-relaxed [&_a]:text-teal-700 [&_a]:underline [&_h2]:pt-6 [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:ml-5 [&_ul]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </div>
  )
}
