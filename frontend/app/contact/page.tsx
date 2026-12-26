import type { Metadata } from "next"

import { SiteFooter } from "@/components/landing/closing"
import { ContactForm } from "@/components/landing/contact-form"
import { SiteNav } from "@/components/landing/site-nav"

export const metadata: Metadata = {
  title: "Talk to us",
  description:
    "Reach the Syrx team for Business plans, Custom enterprise pricing, or hands-on SDK, Wrapper, and Proxy onboarding.",
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>
}) {
  const params = await searchParams
  return (
    <div className="marketing flex min-h-svh flex-col bg-canvas text-ink">
      <SiteNav />
      <main id="main" className="flex-1">
        <section className="shell pt-28 pb-20 sm:pt-32">
          <div className="mb-10 flex max-w-[44rem] flex-col gap-3">
            <p className="type-small font-medium text-muted-ink">Talk to us</p>
            <h1 className="type-display-lg text-ink">
              Let&rsquo;s get your agents protected
            </h1>
            <p className="type-body-lg text-body">
              Upgrade to Business, scope a Custom deployment, or ask us anything about the SDK,
              Wrapper, or Proxy.
            </p>
          </div>
          <ContactForm initialPlan={params.plan} />
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
