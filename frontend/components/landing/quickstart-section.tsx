"use client"

import { useRef, useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { GitHubIcon, REPO_URL } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap"
import { cn } from "@/lib/utils"

type ModeKey = "sdk" | "wrapper" | "proxy"

type IntegrationMode = {
  key: ModeKey
  label: string
  tagline: string
  installTitle: string
  install: string
  codeTitle: string
  code: string
  note: string
}

const MODES: IntegrationMode[] = [
  {
    key: "sdk",
    label: "SDK",
    tagline: "Full governed agent with dynamic tooling, plain-English rules, budgets, and HITL approvals.",
    installTitle: "Terminal",
    install: "pip install aegis-security-sdk",
    codeTitle: "agent.py",
    code: `from aegis import Aegis, OpenAIProvider

agent = (
    Aegis(name="billing-agent", mode="enforce")
    .with_provider(OpenAIProvider(model_id="gpt-4o-mini"))
    .with_tools([lookup_customer, refund_payment])  # dynamic minimization
    .with_policy("Refunds over $500 need approval from finance")
    .with_budget(max_tool_calls=15)
    .with_hitl("dashboard")  # held calls wait in Approvals
)

async with agent:
    result = await agent.run("Refund the duplicate charge on order 4471")`,
    note: "Best when building a new Python agent or multi-agent workflow.",
  },
  {
    key: "wrapper",
    label: "Wrapper",
    tagline: "Drop Syrx around your existing LLM client or tool runner — no agent rewrite required.",
    installTitle: "Terminal",
    install: 'pip install "aegis-security-sdk[openai]"',
    codeTitle: "wrapper.py",
    code: `from openai import OpenAI
from aegis import Aegis, protect

client = OpenAI()
guard = Aegis(name="support-wrapper", mode="enforce")
protect(guard)  # wraps existing prompts, tools & outputs

# Keep your existing orchestration loop and tool functions.
# Syrx screens inputs, narrows allowed tools, and neutralizes
# hidden instructions in tool outputs before the model sees them.`,
    note: "Best when you already have an agent loop in Python and want defense-in-depth fast.",
  },
  {
    key: "proxy",
    label: "Proxy",
    tagline: "OpenAI-compatible drop-in gateway for TypeScript, Go, Rust, Python, or any HTTP client.",
    installTitle: "cURL (monitor or enforce)",
    install: `curl -X POST https://your-syrx-proxy/v1/chat/completions \\
  -H "Authorization: Bearer $OPENAI_API_KEY" \\
  -H "X-Aegis-Key: $AEGIS_API_KEY" \\
  -H "X-Aegis-Mode: enforce" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'`,
    codeTitle: "client.ts",
    code: `import OpenAI from "openai"

// Point any OpenAI SDK at your Syrx Proxy base URL.
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: "https://your-syrx-proxy/v1",
  defaultHeaders: {
    "X-Aegis-Key": process.env.AEGIS_API_KEY!,
    "X-Aegis-Provider": "openai", // openai | groq | nvidia | ollama | anthropic
    "X-Aegis-Mode": "enforce",    // or "monitor" for shadow testing
  },
})

const res = await client.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [{ role: "user", content: "Check invoice INV-8841" }],
})`,
    note: "Best for non-Python stacks, centralized org governance, or shadow-mode rollouts.",
  },
]

const steps = [
  { title: "Pick how you integrate", body: "Start with the Python SDK, drop in the Wrapper, or route through the Proxy." },
  { title: "Write a rule", body: "In plain English, plus dynamic tool minimization and call budgets." },
  { title: "Approve in the dashboard", body: "Risky calls wait for you there. One tap to approve or deny." },
]

const providers = [
  "OpenAI",
  "Anthropic",
  "Gemini",
  "Groq",
  "NVIDIA",
  "Ollama",
  "Hugging Face",
]

/** Minimal code colouring: strings, comments and keywords. */
function highlight(code: string) {
  const pattern =
    /("(?:[^"\\]|\\.)*")|(#.*$|\/\/.*$)|\b(from|import|async|with|await|as|const|new)\b/gm
  const out: React.ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = pattern.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index))
    if (m[1])
      out.push(
        <span key={k++} className="text-[#e9cf8f]">
          {m[1]}
        </span>
      )
    else if (m[2])
      out.push(
        <span key={k++} className="text-muted-ink">
          {m[2]}
        </span>
      )
    else
      out.push(
        <span key={k++} className="text-[#b9c4ad]">
          {m[3]}
        </span>
      )
    last = m.index + m[0].length
  }
  out.push(code.slice(last))
  return out
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-muted-ink hover:text-ink max-sm:h-11"
      aria-label={copied ? "Copied" : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1600)
        } catch {
          setCopied(false)
        }
      }}
    >
      {copied ? (
        <CheckIcon data-icon="inline-start" />
      ) : (
        <CopyIcon data-icon="inline-start" />
      )}
      {copied ? "Copied" : "Copy"}
    </Button>
  )
}

export function QuickstartSection() {
  const stepsRef = useRef<HTMLDivElement>(null)
  const [modeKey, setModeKey] = useState<ModeKey>("sdk")
  const mode = MODES.find((m) => m.key === modeKey) ?? MODES[0]

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      const q = gsap.utils.selector(stepsRef)
      const mm = gsap.matchMedia()
      mm.add({ wide: "(min-width: 640px)", narrow: "(max-width: 639.98px)" }, (ctx) => {
        const wide = ctx.conditions?.wide
        const tl = gsap.timeline({
          scrollTrigger: { trigger: stepsRef.current, start: "top 82%", once: true },
        })
        tl.from(q(".qs-line"), wide ? { scaleX: 0, duration: 1.1, ease: "power2.inOut" } : { scaleY: 0, duration: 1.1, ease: "power2.inOut" }, 0)
          .from(q(".qs-num"), { scale: 0, duration: 0.7, ease: "back.out(2.4)", stagger: 0.36 }, 0.05)
          .from(q(".qs-text"), { y: 12, autoAlpha: 0, duration: 0.7, ease: "expo.out", stagger: 0.36, clearProps: "transform,opacity,visibility" }, 0.15)
      })
      return () => mm.revert()
    },
    { scope: stepsRef }
  )

  return (
    <section
      id="quickstart"
      aria-labelledby="quickstart-title"
      data-nav-tone="dark"
      className="dark flex min-h-[100svh] scroll-mt-16 items-center bg-canvas py-24 text-foreground"
    >
      <div className="shell grid gap-12 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col gap-6 lg:col-span-4">
          <h2
            id="quickstart-title"
            className="max-w-[13ch] type-display-lg text-ink"
          >
            Three ways to plug Syrx in
          </h2>
          <p className="max-w-[30rem] type-body-lg text-body">
            Use the <strong className="font-medium text-ink">SDK</strong>, wrap an existing client
            with the <strong className="font-medium text-ink">Wrapper</strong>, or point any
            language at the <strong className="font-medium text-ink">Proxy</strong>.
          </p>
          <ul
            className="flex max-w-[30rem] flex-wrap gap-2"
            aria-label="Supported model providers"
          >
            {providers.map((p) => (
              <li
                key={p}
                className="rounded-full px-3 py-1.5 type-small text-body ring-1 ring-hairline-strong"
              >
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-3">
            <Button
              size="xl"
              variant="secondary"
              nativeButton={false}
              render={<a href={REPO_URL} target="_blank" rel="noreferrer" />}
            >
              <GitHubIcon data-icon="inline-start" />
              Read the SDK source
            </Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:col-span-8 lg:col-start-5 xl:col-span-7 xl:col-start-6">
          {/* 3-way mode switcher */}
          <div
            role="tablist"
            aria-label="Integration modes"
            className="flex w-full gap-1 rounded-full bg-surface p-1 ring-1 ring-hairline sm:w-fit"
          >
            {MODES.map((m) => {
              const active = m.key === modeKey
              return (
                <button
                  key={m.key}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setModeKey(m.key)}
                  className={cn(
                    "flex-1 rounded-full px-3 py-2 text-center type-small font-medium transition-colors sm:flex-none sm:px-4 sm:py-1.5",
                    active
                      ? "bg-signal text-signal-ink"
                      : "text-body hover:bg-wash hover:text-ink"
                  )}
                >
                  {m.label}
                </button>
              )
            })}
          </div>

          <p className="type-small text-body">{mode.tagline}</p>

          <div className="rounded-2xl bg-surface ring-1 ring-hairline">
            <div className="flex items-center justify-between border-b border-hairline py-1.5 pr-2 pl-5">
              <span className="type-small text-muted-ink">{mode.installTitle}</span>
              <CopyButton text={mode.install} label={`Copy ${mode.label} install command`} />
            </div>
            <pre className="overflow-x-auto px-5 py-4 type-mono text-ink lg:max-xl:text-[0.72rem]">
              {mode.key !== "proxy" ? <span className="text-muted-ink">$ </span> : null}
              {mode.install}
            </pre>
          </div>

          <div className="rounded-2xl bg-surface ring-1 ring-hairline">
            <div className="flex items-center justify-between border-b border-hairline py-1.5 pr-2 pl-5">
              <span className="type-mono text-muted-ink">{mode.codeTitle}</span>
              <CopyButton text={mode.code} label={`Copy ${mode.label} code example`} />
            </div>
            <pre className="overflow-x-auto px-5 py-4 type-mono leading-[1.75] text-ink lg:max-xl:text-[0.72rem]">
              {highlight(mode.code)}
            </pre>
          </div>

          <p className="type-small text-muted-ink">{mode.note}</p>
        </div>

        <div ref={stepsRef} className="flex flex-col gap-7 border-t border-hairline pt-10 lg:col-span-12">
          <h3 className="type-title text-ink">Three steps to your first approval</h3>
          <ol className="qs-steps relative grid gap-7 sm:grid-cols-3 sm:gap-6">
            <span
              aria-hidden="true"
              className="qs-line absolute top-[1.125rem] bottom-[1.125rem] left-[1.0625rem] w-px origin-top bg-hairline-strong sm:top-[1.0625rem] sm:right-[calc(33.333%-1.625rem)] sm:bottom-auto sm:h-px sm:w-auto sm:origin-left"
            />
            <span
              aria-hidden="true"
              className="qs-fill absolute top-[1.125rem] bottom-[1.125rem] left-[1rem] w-0.5 bg-signal sm:top-[1rem] sm:right-[calc(33.333%-1.625rem)] sm:left-[1.0625rem] sm:bottom-auto sm:h-0.5 sm:w-auto"
            />
            {steps.map((s, i) => (
              <li key={s.title} className="qs-step relative flex gap-4 sm:flex-col sm:gap-4">
                <span className="qs-num relative z-10 w-fit shrink-0">
                  <span
                    className={`qs-badge flex size-9 items-center justify-center rounded-full type-small font-medium tabular-nums ring-1 ${
                      i === steps.length - 1
                        ? "bg-signal text-signal-ink ring-signal"
                        : "bg-surface text-ink ring-hairline-strong"
                    }`}
                  >
                    {i + 1}
                  </span>
                </span>
                <span className="qs-text flex flex-col gap-1 pt-1.5 sm:pt-0">
                  <span className="qs-title type-title text-ink">{s.title}</span>
                  <span className="type-body text-body">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
