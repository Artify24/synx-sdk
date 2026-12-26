"use client"

import { useState } from "react"
import { CheckIcon, CopyIcon, MailIcon } from "lucide-react"

import { CONTACT_EMAIL, LINKEDIN_URL, LinkedInIcon } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const TOPICS = [
  { id: "business", label: "Business plan (₹999/mo)" },
  { id: "custom", label: "Custom / Enterprise" },
  { id: "proxy", label: "Dedicated Proxy setup" },
  { id: "general", label: "General question" },
] as const

type TopicId = (typeof TOPICS)[number]["id"]

function normalizeTopic(raw?: string): TopicId {
  if (raw === "business" || raw === "custom" || raw === "proxy" || raw === "general") return raw
  return "custom"
}

export function ContactForm({ initialPlan }: { initialPlan?: string }) {
  const [topic, setTopic] = useState<TopicId>(normalizeTopic(initialPlan))
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [company, setCompany] = useState("")
  const [message, setMessage] = useState("")
  const [copied, setCopied] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const topicLabel = TOPICS.find((t) => t.id === topic)?.label ?? "Custom / Enterprise"
  const subject = `Syrx — ${topicLabel}`
  const formattedBody = [
    `Topic: ${topicLabel}`,
    name ? `Name: ${name}` : null,
    email ? `Email: ${email}` : null,
    company ? `Company: ${company}` : null,
    "",
    message || "Hi Syrx team, I'd like to chat about getting started.",
  ]
    .filter((line) => line !== null)
    .join("\n")

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedBody)}`

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    window.location.href = mailtoHref
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${formattedBody}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="card-live flex flex-col gap-5 rounded-[24px] bg-surface p-6 ring-1 ring-hairline sm:p-8 lg:col-span-8"
      >
        <div className="flex flex-col gap-2">
          <span className="type-small font-medium text-ink">What can we help with?</span>
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((t) => {
              const active = topic === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopic(t.id)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 type-small font-medium transition-colors",
                    active
                      ? "bg-signal text-signal-ink"
                      : "bg-surface-2 text-body ring-1 ring-hairline hover:text-ink"
                  )}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="type-small font-medium text-ink">Your name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Mehta"
              className="h-10 rounded-[12px] bg-surface-2 px-3.5 type-small text-ink placeholder:text-muted-ink ring-1 ring-hairline outline-none focus:ring-hairline-strong"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="type-small font-medium text-ink">Work email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@company.com"
              className="h-10 rounded-[12px] bg-surface-2 px-3.5 type-small text-ink placeholder:text-muted-ink ring-1 ring-hairline outline-none focus:ring-hairline-strong"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="type-small font-medium text-ink">
            Company / project <span className="font-normal text-muted-ink">(optional)</span>
          </span>
          <input
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Acme AI"
            className="h-10 rounded-[12px] bg-surface-2 px-3.5 type-small text-ink placeholder:text-muted-ink ring-1 ring-hairline outline-none focus:ring-hairline-strong"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="type-small font-medium text-ink">How are you planning to use Syrx?</span>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us about your agents, expected monthly requests, or whether you want SDK, Wrapper, or Proxy setup."
            className="resize-none rounded-[12px] bg-surface-2 px-3.5 py-2.5 type-small text-ink placeholder:text-muted-ink ring-1 ring-hairline outline-none focus:ring-hairline-strong"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" size="lg" variant="signal">
            Send via email
            <MailIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={() => void copyDraft()}>
            {copied ? (
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <CopyIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {copied ? "Copied message" : "Copy message"}
          </Button>
        </div>

        {submitted ? (
          <p className="rounded-[12px] bg-surface-2 px-4 py-3 type-small text-body ring-1 ring-hairline">
            Opening your email client to send to{" "}
            <a href={mailtoHref} className="font-medium text-ink underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
            . If it didn&rsquo;t open, click <strong>Copy message</strong> and email us directly.
          </p>
        ) : null}
      </form>

      <aside className="flex flex-col gap-4 lg:col-span-4">
        <div className="card-live flex flex-col gap-3 rounded-[24px] bg-surface-2 p-6 ring-1 ring-hairline">
          <h2 className="type-title text-ink">Direct contact</h2>
          <p className="type-small text-body">
            No bots or ticket queues. Reach the founders directly for Business upgrades, Custom
            plans, or hands-on onboarding with the SDK, Wrapper, or Proxy.
          </p>
          <div className="mt-2 flex flex-col gap-2.5 border-t border-hairline pt-4">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-2.5 type-small font-medium text-ink hover:underline underline-offset-4"
            >
              <MailIcon className="size-4 text-muted-ink" aria-hidden="true" />
              {CONTACT_EMAIL}
            </a>
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2.5 type-small font-medium text-ink hover:underline underline-offset-4"
            >
              <LinkedInIcon className="size-4 text-muted-ink" />
              Syrx on LinkedIn
            </a>
          </div>
        </div>

        <div className="card-live flex flex-col gap-2 rounded-[24px] bg-surface p-6 ring-1 ring-hairline">
          <h3 className="type-small font-semibold text-ink">What happens next</h3>
          <ul className="flex flex-col gap-2 type-small text-body">
            <li>1. We reply within 24 hours.</li>
            <li>2. For Business plans, we share a payment link &amp; upgrade your workspace.</li>
            <li>3. For Custom/Proxy deployments, we hop on a quick call to configure your rules.</li>
          </ul>
        </div>
      </aside>
    </div>
  )
}
