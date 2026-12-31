import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"

import { SiteFooter } from "@/components/landing/closing"
import { SiteNav } from "@/components/landing/site-nav"
import { Button } from "@/components/ui/button"
import { BLOG_POSTS, getPostBySlug } from "@/lib/blog"

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getPostBySlug(slug)
  if (!post) return { title: "Post not found · Syrx" }
  return {
    title: `${post.title} · Syrx Blog`,
    description: post.excerpt,
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getPostBySlug(slug)
  if (!post) notFound()

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <SiteNav />
      <main id="main" className="shell pt-28 pb-24 lg:pt-32">
        <article className="mx-auto max-w-[46rem]">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 type-small text-muted-ink transition-colors hover:text-ink"
          >
            <ArrowLeftIcon className="size-3.5" />
            All posts
          </Link>

          <header className="mt-6 border-b border-hairline pb-8">
            <div className="flex flex-wrap items-center gap-3 type-small text-muted-ink">
              <span className="rounded-full bg-wash px-2.5 py-0.5 text-xs font-medium text-ink">
                {post.category}
              </span>
              <span>{post.date}</span>
              <span>·</span>
              <span>{post.readTime}</span>
              <span>·</span>
              <span>{post.author}</span>
            </div>
            <h1 className="mt-4 type-display-lg text-ink">{post.title}</h1>
            <p className="mt-4 type-body text-body">{post.excerpt}</p>
          </header>

          <div className="mt-10 flex flex-col gap-5 text-[1rem] leading-8 text-body">
            {post.blocks.map((block, idx) => {
              if (block.type === "h2") {
                return (
                  <h2
                    key={idx}
                    className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink"
                  >
                    {block.text}
                  </h2>
                )
              }
              if (block.type === "ul") {
                return (
                  <ul key={idx} className="list-disc space-y-2 pl-6">
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )
              }
              if (block.type === "code") {
                return (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-2xl bg-surface-2 ring-1 ring-hairline"
                  >
                    {block.title && (
                      <div className="border-b border-hairline px-4 py-2 type-mono text-xs text-muted-ink">
                        {block.title}
                      </div>
                    )}
                    <pre className="overflow-x-auto p-4 type-mono text-sm leading-relaxed text-ink">
                      <code>{block.code}</code>
                    </pre>
                  </div>
                )
              }
              return <p key={idx}>{block.text}</p>
            })}
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface-2 p-6 ring-1 ring-hairline">
            <div>
              <p className="font-semibold text-ink">Put Syrx in front of your agent</p>
              <p className="mt-1 type-small text-muted-ink">
                Install syrx-security-sdk or read the full docs in minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="outline" nativeButton={false} render={<Link href="/docs" />}>
                Read docs
              </Button>
              <Button variant="signal" nativeButton={false} render={<Link href="/register" />}>
                Get started
              </Button>
            </div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  )
}
