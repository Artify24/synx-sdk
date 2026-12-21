"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import { motion } from "motion/react"

import { StatusChip } from "@/components/landing/status-chip"
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from "@/lib/gsap"
import { cn } from "@/lib/utils"

type Kind = "ran" | "held" | "blocked"
type Call = { t: number; risk: number; kind: Kind; approved?: boolean }

const THRESHOLD = 0.7

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One sample day of tool calls for the illustration. Busier during working hours. */
function sampleDay(): Call[] {
  const rand = mulberry32(42)
  const calls: Call[] = []
  while (calls.length < 230) {
    const t = rand()
    const hour = t * 24
    const busy = hour > 7 && hour < 20 ? 1 : 0.25
    if (rand() > busy) continue
    const r = rand()
    if (r < 0.88) {
      // Routine: mostly low scores, a long thin tail toward the line.
      const risk = Math.min(0.66, Math.pow(rand(), 2.2) * 0.62 + 0.03)
      calls.push({ t, risk, kind: "ran" })
    } else if (r < 0.975) {
      calls.push({
        t,
        risk: THRESHOLD + 0.04 + rand() * 0.2,
        kind: "held",
        approved: rand() < 0.78,
      })
    } else {
      calls.push({ t, risk: 0.9 + rand() * 0.08, kind: "blocked" })
    }
  }
  // Two calls blocked by an argument check, whatever their score.
  calls.push(
    { t: 0.43, risk: 0.24, kind: "blocked" },
    { t: 0.71, risk: 0.31, kind: "blocked" }
  )
  return calls.sort((a, b) => a.t - b.t)
}

const HOURS = ["00:00", "06:00", "12:00", "18:00", "24:00"]
/** Seconds the day takes to play out when the chart scrolls into view. */
const DAY = 2.8
/** The tooltip glides from dot to dot on a calm spring. */
const GLIDE = { type: "spring", stiffness: 420, damping: 32, mass: 0.7 } as const

function clock(t: number) {
  const m = Math.round(t * 24 * 60)
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
}

function verdict(c: Call) {
  if (c.kind === "ran") return "Ran. Under the line, no one was asked."
  if (c.kind === "blocked")
    return c.risk < THRESHOLD ? "Blocked by an argument check, whatever its score." : "Blocked before it ran."
  return c.approved ? "Held, then approved by a person." : "Held, then denied by a person."
}

export function DecisionLine() {
  const root = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const ranCount = useRef<HTMLSpanElement>(null)
  const heldCount = useRef<HTMLSpanElement>(null)
  const blockedCount = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState({ w: 1000, h: 380 })
  const [hover, setHover] = useState<number | null>(null)
  const [last, setLast] = useState<number | null>(null)
  const [focusKind, setFocusKind] = useState<Kind | null>(null)
  const calls = useMemo(() => sampleDay(), [])

  useEffect(() => {
    const el = frame.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width)
      if (w > 0) setSize({ w, h: w < 640 ? 270 : 380 })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const compact = size.w < 640
  const pad = compact
    ? { l: 26, r: 8, t: 30, b: 30 }
    : { l: 44, r: 12, t: 22, b: 34 }
  const x = (t: number) => pad.l + t * (size.w - pad.l - pad.r)
  const y = (risk: number) => pad.t + (1 - risk) * (size.h - pad.t - pad.b)
  const lineY = y(THRESHOLD)
  const counts = useMemo(
    () => ({
      ran: calls.filter((c) => c.kind === "ran").length,
      held: calls.filter((c) => c.kind === "held").length,
      blocked: calls.filter((c) => c.kind === "blocked").length,
    }),
    [calls]
  )

  // The day plays out once when the chart scrolls into view: a playhead sweeps
  // left to right and each call appears as it passes. Routine calls pop in;
  // held calls arrive on the line and rise to their score, dropping their
  // dotted stem; a person's decision then pops onto the line; blocked calls
  // flash. The totals count up with the playhead. Transform and opacity only.
  useGSAP(
    () => {
      const q = gsap.utils.selector(root)
      const totals = (upTo: number) => {
        let ran = 0
        let held = 0
        let blocked = 0
        for (const c of calls) {
          if (c.t > upTo) break
          if (c.kind === "ran") ran++
          else if (c.kind === "held") held++
          else blocked++
        }
        if (ranCount.current) ranCount.current.textContent = String(ran)
        if (heldCount.current) heldCount.current.textContent = String(held)
        if (blockedCount.current) blockedCount.current.textContent = String(blocked)
      }
      if (prefersReducedMotion()) {
        totals(1)
        return
      }
      totals(0)

      const tl = gsap.timeline({ paused: true, defaults: { ease: "back.out(2.2)" } })
      tl.from(q(".dl-line"), { scaleX: 0, transformOrigin: "0% 50%", duration: 1, ease: "expo.out" }, 0)
      // the playhead and the counters run together
      const head = { t: 0 }
      const headEl = q(".dl-head")[0] as unknown as SVGElement | undefined
      tl.fromTo(q(".dl-head"), { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "none" }, 0.2)
        .to(
          head,
          {
            t: 1,
            duration: DAY,
            ease: "none",
            onUpdate: () => {
              totals(head.t)
              if (headEl) gsap.set(headEl, { x: head.t * Number(headEl.dataset.span ?? 0) })
            },
          },
          0.2
        )
        .to(q(".dl-head"), { opacity: 0, duration: 0.4, ease: "none" }, 0.2 + DAY)

      // CSS transitions on these marks would fight the timeline (and, in dev, the effect's
      // second run would read a half-faded opacity as its end value), so they pause while it plays
      // and every tween names its end state.
      const host = root.current
      host?.setAttribute("data-playing", "")
      const marks = q(".dl-dot, .dl-link, .dl-mark")

      q(".dl-dot").forEach((el: Element) => {
        const d = (el as SVGElement).dataset
        const at = 0.2 + Number(d.t) * DAY
        if (d.kind === "held") {
          tl.fromTo(el, { y: Number(d.dy), scale: 0, transformOrigin: "50% 50%" }, { y: 0, scale: 1, transformOrigin: "50% 50%", duration: 0.7, ease: "back.out(1.6)" }, at)
        } else if (d.kind === "blocked") {
          tl.fromTo(el, { scale: 2.2, opacity: 0, transformOrigin: "50% 50%" }, { scale: 1, opacity: 1, transformOrigin: "50% 50%", duration: 0.6, ease: "back.out(1.4)" }, at)
        } else {
          tl.fromTo(el, { scale: 0, opacity: 0, transformOrigin: "50% 50%" }, { scale: 1, opacity: 1, transformOrigin: "50% 50%", duration: 0.45 }, at)
        }
      })
      q(".dl-link").forEach((el: Element) => {
        const at = 0.2 + Number((el as SVGElement).dataset.t) * DAY + 0.15
        tl.fromTo(el, { scaleY: 0, opacity: 0, transformOrigin: "50% 100%" }, { scaleY: 1, opacity: 0.7, transformOrigin: "50% 100%", duration: 0.5, ease: "power3.out" }, at)
      })
      q(".dl-mark").forEach((el: Element) => {
        const at = 0.2 + Number((el as SVGElement).dataset.t) * DAY + 0.45
        tl.fromTo(el, { scale: 0, opacity: 0, transformOrigin: "50% 50%" }, { scale: 1, opacity: 1, transformOrigin: "50% 50%", duration: 0.5, ease: "back.out(3)" }, at)
      })
      // hand the marks back to CSS when done, so hover can dim and grow them
      const release = () => {
        gsap.set(marks, { clearProps: "all" })
        marks.forEach((el: Element) => {
          el.removeAttribute("style")
          el.removeAttribute("transform")
        })
        host?.removeAttribute("data-playing")
      }
      tl.eventCallback("onComplete", () => {
        release()
        totals(1)
      })

      ScrollTrigger.create({
        trigger: root.current,
        start: "top 70%",
        once: true,
        onEnter: () => tl.play(),
      })
    },
    { scope: root, dependencies: [size.h], revertOnUpdate: true }
  )

  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect()
    const px = ((ev.clientX - r.left) / r.width) * size.w
    const py = ((ev.clientY - r.top) / r.height) * size.h
    let best = -1
    let bestD = 30 * 30
    calls.forEach((c, i) => {
      const d = (x(c.t) - px) ** 2 + (y(c.risk) - py) ** 2
      const bias = c.kind === "ran" ? 1.2 : 1
      if (d * bias < bestD) {
        bestD = d * bias
        best = i
      }
    })
    const next = best === -1 ? null : best
    if (next !== hover) setHover(next)
    if (next !== null && next !== last) setLast(next)
  }

  const lit = (c: Call, i: number) => (hover !== null ? hover === i : focusKind ? c.kind === focusKind : true)
  const dim = hover !== null || focusKind !== null
  const shown = last !== null ? calls[last] : null
  const tipWidth = Math.min(240, Math.max(180, size.w - 16))
  const tipLeft = shown
    ? Math.max(
        4,
        Math.min(
          size.w - tipWidth - 4,
          x(shown.t) > size.w - tipWidth - 24 ? x(shown.t) - tipWidth - 12 : x(shown.t) + 12
        )
      )
    : 0
  const tipTop = shown ? Math.max(0, Math.min(size.h - 96, y(shown.risk) - 36)) : 0

  return (
    <div
      ref={root}
      className="card-live rounded-[20px] bg-surface p-4 ring-1 ring-hairline sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="flex items-baseline gap-2.5">
          <span className="type-mono text-ink">billing-agent</span>
          <span className="type-small text-muted-ink">tool calls, one day</span>
        </p>
        <ul
          className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-x-2 sm:gap-y-2"
          aria-label="Totals for the day. Point or tap one to pick its calls out"
        >
          {(
            [
              ["ran", "neutral", "Ran", ranCount, counts.ran],
              ["held", "held", "Held", heldCount, counts.held],
              ["blocked", "blocked", "Blocked", blockedCount, counts.blocked],
            ] as const
          ).map(([kind, tone, label, ref, total]) => (
            <li key={kind}>
              <button
                type="button"
                aria-pressed={focusKind === kind}
                onClick={() => setFocusKind((cur) => (cur === kind ? null : kind))}
                onPointerEnter={(e) => e.pointerType === "mouse" && setFocusKind(kind)}
                onPointerLeave={(e) => e.pointerType === "mouse" && setFocusKind(null)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 transition-[background-color,scale] duration-500 ease-(--spring-pop) sm:w-auto sm:justify-start sm:gap-2 sm:pr-2.5",
                  focusKind === kind && "scale-105 bg-surface-2"
                )}
              >
                <StatusChip tone={tone} className="max-sm:px-2 max-sm:text-[11px]">
                  {label}
                </StatusChip>
                <span ref={ref} className="type-mono text-ink tabular-nums max-sm:text-xs">
                  {total}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div ref={frame} className="dl-frame relative mt-5 w-full">
        <svg
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
          role="img"
          aria-label={`Scatter of ${calls.length} tool calls over one day by risk score. ${counts.ran} ran below the line, ${counts.held} were held above it, ${counts.blocked} were blocked.`}
          className="block h-auto max-w-full cursor-crosshair touch-pan-y overflow-visible select-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {/* subtle band marking the review zone above the threshold */}
          <rect
            x={pad.l}
            y={pad.t}
            width={Math.max(0, size.w - pad.l - pad.r)}
            height={Math.max(0, lineY - pad.t)}
            fill="var(--held)"
            fillOpacity={0.05}
            pointerEvents="none"
          />

          {/* risk axis */}
          {[0, 0.5, 1].map((r) => (
            <g key={r}>
              <line
                x1={pad.l}
                x2={size.w - pad.r}
                y1={y(r)}
                y2={y(r)}
                stroke="var(--hairline)"
                strokeWidth={1}
              />
              <text
                x={pad.l - (compact ? 6 : 10)}
                y={y(r) + 4}
                textAnchor="end"
                className="fill-muted-ink font-mono text-[10px]"
              >
                {r.toFixed(1)}
              </text>
            </g>
          ))}
          <text
            x={pad.l - (compact ? 6 : 10)}
            y={lineY + 3.5}
            textAnchor="end"
            className="fill-ink font-mono text-[10px]"
          >
            {THRESHOLD.toFixed(1)}
          </text>
          {/* time axis */}
          {HOURS.map((label, i) =>
            compact && i % 2 === 1 ? null : (
              <text
                key={label}
                x={x(i / 4)}
                y={size.h - 10}
                textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"}
                className="fill-muted-ink font-mono text-[10px]"
              >
                {label}
              </text>
            )
          )}

          {/* crosshair on the call under the pointer */}
          {shown ? (
            <g aria-hidden="true" pointerEvents="none">
              <motion.line
                x1={0}
                x2={0}
                y1={pad.t}
                y2={size.h - pad.b}
                stroke="var(--hairline-strong)"
                strokeDasharray="3 3"
                initial={false}
                animate={{ x: x(shown.t), opacity: hover !== null ? 1 : 0 }}
                transition={{ x: GLIDE, opacity: { duration: 0.2 } }}
              />
            </g>
          ) : null}

          <g className="dl-plot" data-dim={dim ? "" : undefined}>
            {/* held calls hang from the line until someone decides */}
            {calls.map((c, i) =>
              c.kind === "held" ? (
                <line
                  key={`l${i}`}
                  className={cn("dl-link", lit(c, i) && "is-lit")}
                  data-t={c.t}
                  x1={x(c.t)}
                  x2={x(c.t)}
                  y1={y(c.risk) + (compact ? 2.5 : 4)}
                  y2={lineY}
                  stroke="var(--held-ring)"
                  strokeWidth={compact ? 0.75 : 1}
                  strokeOpacity={compact ? 0.55 : 1}
                  strokeDasharray={compact ? "1.5 2.5" : "2 3"}
                />
              ) : null
            )}

            {/* the decision line */}
            <line
              className="dl-line"
              x1={pad.l}
              x2={size.w - pad.r}
              y1={lineY}
              y2={lineY}
              stroke="var(--ink)"
              strokeWidth={compact ? 1.25 : 1.5}
            />

            {calls.map((c, i) => {
              const cx = x(c.t)
              const cy = y(c.risk)
              const common = {
                className: cn("dl-dot", lit(c, i) && "is-lit", hover === i && "is-hot"),
                "data-t": c.t,
                "data-kind": c.kind,
                "data-dy": lineY - cy,
                cx,
                cy,
              }
              if (c.kind === "ran") {
                return (
                  <circle
                    key={i}
                    {...common}
                    r={compact ? 1.6 : 2.6}
                    fill="var(--dot-neutral)"
                    fillOpacity={compact ? 0.65 : 1}
                  />
                )
              }
              if (c.kind === "held") {
                return (
                  <circle
                    key={i}
                    {...common}
                    r={compact ? 2.7 : 4.2}
                    fill="var(--held)"
                    stroke="var(--held-ring)"
                    strokeWidth={compact ? 1 : 1.5}
                  />
                )
              }
              return <circle key={i} {...common} r={compact ? 2.9 : 4.6} fill="var(--blocked)" />
            })}

            {/* where a person decided: lime for approved, red for denied */}
            {calls.map((c, i) => {
              const markSize = compact ? 4 : 6
              return c.kind !== "held" ? null : c.approved ? (
                <circle
                  key={`m${i}`}
                  className={cn("dl-mark", lit(c, i) && "is-lit")}
                  data-t={c.t}
                  cx={x(c.t)}
                  cy={lineY}
                  r={compact ? 2.1 : 3.6}
                  fill="var(--signal)"
                  stroke="var(--ink)"
                  strokeWidth={compact ? 1 : 1.5}
                />
              ) : (
                <rect
                  key={`m${i}`}
                  className={cn("dl-mark", lit(c, i) && "is-lit")}
                  data-t={c.t}
                  x={x(c.t) - markSize / 2}
                  y={lineY - markSize / 2}
                  width={markSize}
                  height={markSize}
                  rx={1}
                  fill="var(--blocked)"
                  stroke="var(--surface)"
                  strokeWidth={1}
                />
              )
            })}
          </g>

          {/* the playhead that walks the day when the chart first appears */}
          <line
            className="dl-head"
            aria-hidden="true"
            data-span={size.w - pad.l - pad.r}
            x1={pad.l}
            x2={pad.l}
            y1={pad.t - 6}
            y2={size.h - pad.b}
            stroke="var(--signal-ink)"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0}
            pointerEvents="none"
          />

          {/* drawn last, with a surface halo, so dots never cover it */}
          <text
            x={size.w - pad.r}
            y={compact ? pad.t - 10 : lineY - 10}
            textAnchor="end"
            stroke="var(--surface)"
            strokeWidth={5}
            strokeLinejoin="round"
            paintOrder="stroke"
            className="pointer-events-none fill-ink text-[10px] font-medium sm:text-[11px]"
          >
            {compact ? "Needs a person · ≥ 0.7" : "Needs a person"}
          </text>
        </svg>

        {shown ? (
          <motion.div
            role="status"
            style={{ width: tipWidth }}
            className="pointer-events-none absolute top-0 left-0 z-10 flex flex-col gap-1.5 rounded-[12px] bg-surface p-3 shadow-float ring-1 ring-hairline"
            initial={false}
            animate={{ x: tipLeft, y: tipTop, opacity: hover !== null ? 1 : 0, scale: hover !== null ? 1 : 0.96 }}
            transition={{ x: GLIDE, y: GLIDE, opacity: { duration: 0.18 }, scale: { duration: 0.18 } }}
          >
            <div className="flex items-center justify-between gap-2">
              <StatusChip tone={shown.kind === "ran" ? "neutral" : shown.kind}>
                {shown.kind === "ran" ? "Ran" : shown.kind === "held" ? "Held" : "Blocked"}
              </StatusChip>
              <span className="type-mono text-muted-ink">{clock(shown.t)}</span>
            </div>
            <p className="type-small text-ink">{verdict(shown)}</p>
            <p className="type-mono text-muted-ink">risk score {shown.risk.toFixed(2)}</p>
          </motion.div>
        ) : null}
      </div>
    </div>
  )
}

export function DecideSection() {
  return (
    <section
      id="decide"
      aria-labelledby="decide-title"
      className="flex min-h-[100svh] scroll-mt-16 items-center py-24"
    >
      <div className="shell">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <h2
            id="decide-title"
            className="type-display-lg text-ink lg:col-span-7"
          >
            Every tool call lands on one side of the line
          </h2>
          <p className="max-w-[34rem] type-body-lg text-body lg:col-span-5">
            Each dot is one call, placed by its risk score. Under the line, it
            runs. Over it, the call is <StatusChip tone="held">Held</StatusChip>{" "}
            until a person decides. Calls that fail a check are{" "}
            <StatusChip tone="blocked">Blocked</StatusChip> before they run.
          </p>
        </div>
        <div className="mt-12">
          <DecisionLine />
        </div>
      </div>
    </section>
  )
}
