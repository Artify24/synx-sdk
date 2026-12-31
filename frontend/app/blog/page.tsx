import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { SiteFooter } from "@/components/landing/closing"
import { SiteNav } from "@/components/landing/site-nav"
import { BLOG_POSTS } from "@/lib/blog"

export const metadata: Metadata = {
  title: "Blog · Syrx",
  description:
    "Engineering notes, security architecture deep dives, and release updates from the Syrx team.",
}

export default function BlogPage() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <SiteNav />
      <main id="main" className="shell pt-28 pb-24 lg:pt-32">
        <header className="max-w-2xl border-b border-hairline pb-10">
          <p className="type-mono text-xs uppercase tracking-[0.14em] text-muted-ink">Blog</p>
          <h1 className="mt-3 type-display-lg text-ink">
            Engineering notes on AI agent security
          </h1>
          <p className="mt-4 type-body text-body">
            Architecture deep dives, release announcements, and practical patterns for governing
            tool-calling agents in production.
          </p>
        </header>

        <section className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {BLOG_POSTS.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex flex-col justify-between rounded-2xl bg-surface-2 p-6 ring-1 ring-hairline transition-colors hover:ring-ink/30"
            >
              <div>
                <div className="flex items-center justify-between gap-2 type-small text-muted-ink">
                  <span className="rounded-full bg-wash px-2.5 py-0.5 text-xs font-medium text-ink">
                    {post.category}
                  </span>
                  <span>{post.readTime}</span>
                </div>
                <h2 className="mt-4 text-lg font-semibold leading-snug tracking-[-0.02em] text-ink group-hover:underline">
                  {post.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-body">{post.excerpt}</p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4 type-small text-muted-ink">
                <span>{post.date}</span>
                <span className="inline-flex items-center gap-1 font-medium text-ink">
                  Read
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
