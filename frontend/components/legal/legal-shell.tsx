import Link from "next/link"
import { ArrowLeftIcon } from "lucide-react"

import { SiteFooter } from "@/components/landing/closing"
import { SiteNav } from "@/components/landing/site-nav"

export type LegalSection = {
  id: string
  title: string
}

export function LegalShell({
  badge,
  title,
  lastUpdated,
  summary,
  sections,
  children,
}: {
  badge: string
  title: string
  lastUpdated: string
  summary: string[]
  sections: LegalSection[]
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <SiteNav />
      <main id="main" className="shell pt-28 pb-24 lg:pt-32">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 type-small text-muted-ink transition-colors hover:text-ink"
        >
          <ArrowLeftIcon className="size-3.5" />
          Back to home
        </Link>

        <header className="mt-6 max-w-3xl border-b border-hairline pb-8">
          <p className="type-mono text-xs uppercase tracking-[0.14em] text-muted-ink">{badge}</p>
          <h1 className="mt-3 type-display-lg text-ink">{title}</h1>
          <p className="mt-3 type-small text-muted-ink">Last updated {lastUpdated}</p>
        </header>

        <div className="mt-10 grid gap-12 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="lg:sticky lg:top-24">
              <p className="type-small font-medium text-ink">On this page</p>
              <nav aria-label="Document sections" className="mt-3">
                <ul className="flex flex-col gap-1.5 border-l border-hairline pl-3">
                  <li>
                    <a
                      href="#in-short"
                      className="block py-0.5 type-small text-muted-ink transition-colors hover:text-ink"
                    >
                      In short
                    </a>
                  </li>
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="block py-0.5 type-small text-muted-ink transition-colors hover:text-ink"
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </aside>

          <article className="flex flex-col gap-10 lg:col-span-9 lg:max-w-[46rem]">
            <section
              id="in-short"
              className="scroll-mt-24 rounded-2xl bg-surface-2 p-6 ring-1 ring-hairline"
            >
              <h2 className="type-small font-semibold text-ink">In short</h2>
              <ul className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-body">
                {summary.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink/50" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {children}
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

export function LegalBlock({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-24 flex flex-col gap-3">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink">{title}</h2>
      <div className="flex flex-col gap-3 text-[0.95rem] leading-7 text-body">{children}</div>
    </section>
  )
}
