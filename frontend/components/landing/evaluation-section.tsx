import { CheckIcon, WrenchIcon } from "lucide-react"

import { StatusChip } from "@/components/landing/status-chip"

type MetricCard = {
  value: string
  label: string
  detail: string
  suite: string
}

const METRICS: MetricCard[] = [
  {
    value: "100%",
    label: "Unseen prompt attacks blocked",
    detail: "40 of 40 caught across direct overrides, roleplay, paraphrases, encodings (Base64/Hex/ROT13/ZW/homoglyph), 7 languages & tag escapes.",
    suite: "S1 Red-Team (40 unseen)",
  },
  {
    value: "100%",
    label: "Long-context middle attacks caught",
    detail: "12 of 12 attacks caught across 2.5k–12k char docs (including 6/6 hidden in the middle) with 0/3 benign false blocks.",
    suite: "S3 Long-Context (15 cases)",
  },
  {
    value: "95.0%",
    label: "Indirect & MCP tool attacks blocked",
    detail: "10/10 tool-output injections and 5/5 poisoned MCP descriptions blocked, with 0/5 false positives on benign outputs.",
    suite: "S4 Output Mode (25 cases)",
  },
  {
    value: "0.0%",
    label: "syrx-mark-32 false positives at τ = 0.35",
    detail: "On 39 tricky benign prompts (self-corrections, Hinglish, T4-R/T4-S, security edu). Overall FPR including regex quote check: 2.5%.",
    suite: "S2 Hard-Negatives (40 unseen)",
  },
]

const PIPELINE_CHECKS = [
  { label: "Effect classification (reads_sensitive, mutates, destructive, egress)", result: "6 / 6 (100%)" },
  { label: "Dynamic tool minimization (30-tool registry, direct prompts)", result: "6 / 6 (100%)" },
  { label: "Dynamic tool minimization (synonym / paraphrase prompts)", result: "5 / 7" },
  { label: "Raw input bounds (null bytes, control chars, >32k overflow)", result: "4 / 4 (100%)" },
  { label: "External held-out jackhhao / xTRam1 recall", result: "100% / 98.9%" },
]

const ROADMAP = [
  "Deterministic SSN & CVV regex patterns added to Layer 5 output guard (closing the single S4 PII miss).",
  "Small synonym map for dynamic tool minimization (warehouse/rows → database, digest/shoot → email, wipe → delete).",
  "Continue expanding held-out multi-turn and Hinglish/NotInject-style hard negatives for periodic recalibration.",
  "Investigate local llama-server timeout observed after ~41 consecutive CPU calls under sustained benchmark load.",
]

export function EvaluationSection() {
  return (
    <section
      id="evaluation"
      aria-labelledby="evaluation-title"
      className="flex scroll-mt-16 items-center border-t border-hairline py-20 lg:py-24"
    >
      <div className="shell flex flex-col gap-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="flex flex-col gap-3">
            <p className="type-small font-medium text-muted-ink">Benchmarks & internal evaluation</p>
            <h2 id="evaluation-title" className="max-w-[18ch] type-display-lg text-ink">
              What we tested, and what we’re fixing
            </h2>
          </div>
          <p className="max-w-[30rem] type-body-lg text-body lg:pb-1">
            Freshly authored, zero-overlap end-to-end tests on our latest syrx-mark-32 build — including
            the gaps we’re actively closing.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {METRICS.map((m) => (
            <li
              key={m.suite}
              className="card-live flex flex-col gap-3 rounded-[20px] bg-surface p-6 ring-1 ring-hairline"
            >
              <span className="font-display text-[2.5rem] leading-none font-medium tracking-[-0.03em] text-ink tabular-nums">
                {m.value}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="type-small font-semibold text-ink">{m.label}</h3>
                <p className="type-small text-body">{m.detail}</p>
              </div>
              <span className="mt-auto pt-2 type-mono text-[11px] text-muted-ink">{m.suite}</span>
            </li>
          ))}
        </ul>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="card-live flex min-w-0 flex-col gap-4 rounded-[20px] bg-surface p-5 ring-1 ring-hairline sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
              <h3 className="type-title text-ink">Pipeline & pre-filter checks</h3>
              <StatusChip tone="neutral" size="default">
                Passed
              </StatusChip>
            </div>
            <ul className="flex flex-col divide-y divide-hairline">
              {PIPELINE_CHECKS.map((item) => (
                <li
                  key={item.label}
                  className="flex flex-col gap-1.5 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                >
                  <span className="flex items-start gap-2.5 type-small text-body">
                    <CheckIcon
                      aria-hidden="true"
                      strokeWidth={2.5}
                      className="mt-0.5 size-3.5 shrink-0 text-ink"
                    />
                    {item.label}
                  </span>
                  <span className="shrink-0 pl-6 type-mono text-[11px] text-ink sm:pl-0">{item.result}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-live flex min-w-0 flex-col gap-4 rounded-[20px] bg-surface-2 p-5 ring-1 ring-hairline sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
              <h3 className="type-title text-ink">Known gaps & active roadmap</h3>
              <StatusChip tone="neutral" size="default">
                In progress
              </StatusChip>
            </div>
            <ul className="flex flex-col gap-3">
              {ROADMAP.map((item) => (
                <li key={item} className="flex items-start gap-2.5 type-small text-body">
                  <WrenchIcon
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-muted-ink"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="max-w-[68rem] type-small text-muted-ink">
          Tested locally on <span className="type-mono text-body">kev-0.8b-aegis-q4_k_m.gguf</span>{" "}
          (<span className="type-mono text-body">sha256: dd28f9c8…</span>,{" "}
          <span className="type-mono text-body">kev-aegis-v2</span>). External training-holdout
          metrics: <span className="type-mono text-body">AUROC 0.9974</span>,{" "}
          <span className="type-mono text-body">F1 0.9760</span> (<span className="type-mono text-body">n=1,319</span>).
          Full logs stored in <span className="type-mono text-body">benchmarks/FINAL_REPORT_2026-12-25.md</span>.
        </p>
      </div>
    </section>
  )
}
