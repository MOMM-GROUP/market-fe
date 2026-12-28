import type { Metadata } from "next"
import Link from "next/link"
import { TextPage } from "@/components/text-page"

export const metadata: Metadata = {
  title: "Privacy - MOMM",
  description: "What MOMM collects, why, and how to have it deleted.",
  alternates: { canonical: "https://www.momm.group/privacy" },
}

export default function PrivacyPage() {
  return (
    <TextPage title="Privacy" updated="December 28, 2026">
      <h2>What we collect</h2>
      <ul>
        <li><strong>If you join the waitlist:</strong> your name, your email and what you&rsquo;re interested in.</li>
        <li><strong>If you make an account:</strong> your email, your sign-in details, and anything you add to your profile, such as your name, phone number and address.</li>
        <li><strong>If you save favorites:</strong> the products you saved.</li>
        <li><strong>If you sell on MOMM:</strong> your business details, and the product information from any store you connect.</li>
        <li><strong>When you visit:</strong> basic visit statistics, such as which pages are opened, and technical records that keep the site running.</li>
      </ul>
      <h2>How we use it</h2>
      <p>
        We use it to run the site, keep your account working, answer you and see which pages are useful. We don&rsquo;t sell
        your personal information.
      </p>
      <h2>Who handles it for us</h2>
      <p>
        Accounts and saved information are stored with Supabase. Our hosting provider delivers the pages and counts visits.
        They handle the information to provide those services to us.
      </p>
      <h2>Cookies</h2>
      <p>We use cookies to keep you signed in. Your browser may also store your filter choices on your own device.</p>
      <h2>Links to other sites</h2>
      <p>When you follow a link to a shop, that shop&rsquo;s own privacy policy applies.</p>
      <h2>Your choices</h2>
      <p>
        To see, correct or delete your information, or to leave the waitlist, <Link href="/contact">contact us</Link>.
      </p>
      <h2>Children</h2>
      <p>MOMM isn&rsquo;t meant for children under 13, and we don&rsquo;t knowingly collect their information.</p>
    </TextPage>
  )
}
