import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = {
  title: "Accessibility - MOMM",
  description: "How to tell MOMM about something you can't use.",
  alternates: { canonical: "https://www.momm.group/accessibility" },
}

export default function AccessibilityPage() {
  return (
    <TextPage title="Accessibility">
      <p>
        We want everyone to be able to use MOMM, including people who use a keyboard, a screen reader or larger text. The site
        hasn&rsquo;t had a full accessibility review yet, so some parts may not work well.
      </p>
      <p>
        If something gets in your way, <Link href="/contact">tell us</Link> which page it was on and what happened. We&rsquo;ll
        work on a fix and help you find what you need in the meantime.
      </p>
    </TextPage>
  )
}
