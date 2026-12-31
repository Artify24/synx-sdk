export type BlogBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "code"; title?: string; code: string }

export type BlogPost = {
  slug: string
  title: string
  excerpt: string
  date: string
  readTime: string
  category: "Release" | "Architecture" | "Security"
  author: string
  blocks: BlogBlock[]
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "introducing-syrx-runtime-security",
    title: "Introducing Syrx: Runtime Tool-Call Security for AI Agents",
    excerpt:
      "Why we built syrx-security-sdk — a pure-Python, defense-in-depth runtime firewall with local MicroBrain scanning, plain-English policies, and signed human approvals.",
    date: "31 December 2026",
    readTime: "4 min read",
    category: "Release",
    author: "Syrx Team",
    blocks: [
      {
        type: "p",
        text: "AI agents are moving from chatbots that suggest answers to systems that execute SQL queries, send emails, issue refunds, and call internal APIs. When an agent can act on the real world, a single prompt injection turns into a real incident.",
      },
      {
        type: "p",
        text: "Syrx (syrx-security-sdk) sits between untrusted inputs and your agent's tools. It enforces least-privilege tool allowlists, validates arguments before execution, scans tool outputs for indirect prompt injection, and parks risky calls for out-of-band human approval.",
      },
      { type: "h2", text: "Install in one command" },
      {
        type: "code",
        title: "Terminal",
        code: `pip install syrx-security-sdk`,
      },
      {
        type: "code",
        title: "agent.py",
        code: `from syrx import Syrx, OpenAIProvider

agent = (
    Syrx(name="billing-agent", mode="enforce")
    .with_provider(OpenAIProvider(model_id="gpt-4o-mini"))
    .with_tools([lookup_customer, refund_payment])
    .with_policy("Refunds over $500 need approval from finance")
    .with_hitl("dashboard")
)`,
      },
      { type: "h2", text: "What ships out of the box" },
      {
        type: "ul",
        items: [
          "Pure-Python wheel across Python 3.10–3.14 on Linux, macOS, and Windows.",
          "Local SYRX Mark-32 classification with SHA-256 verified model weights.",
          "Metadata-only cloud telemetry by default — raw prompts stay on your machine unless you opt in.",
          "Open-source core on GitHub under the MIT License (github.com/syrx24/Syrx).",
        ],
      },
    ],
  },
  {
    slug: "why-prompt-guardrails-alone-fail",
    title: "Why Prompt Guardrails Alone Fail — Defense in Depth for Agents",
    excerpt:
      "A single input classifier won't stop multi-step indirect injection or bad tool arguments. Here is how Syrx splits enforcement across Layer 1, Layer 2, and Layer 5.",
    date: "28 December 2026",
    readTime: "6 min read",
    category: "Architecture",
    author: "Syrx Team",
    blocks: [
      {
        type: "p",
        text: "Most teams start by putting one prompt filter in front of their LLM. It helps against naive jailbreaks, but real agent failures happen after the first turn — when a tool returns poisoned HTML, a planner hallucinates extra parameters, or an attacker chains harmless-looking calls.",
      },
      { type: "h2", text: "Three independent enforcement boundaries" },
      {
        type: "ul",
        items: [
          "Layer 1 (Request Firewall): Deterministic de-obfuscation (Base64, Hex, ROT13, URL, Unicode) plus local MicroBrain risk scoring and least-privilege tool allowlisting.",
          "Layer 2 (Execution Governance): Per-tool-call authorization, argument bounds, comment-stripped SQL checks, sensitive-column blocking, and budget caps right before a tool runs.",
          "Layer 5 (Output Sanitizer): Structural isolation and indirect-injection scanning on tool outputs before they re-enter the model context.",
        ],
      },
      {
        type: "p",
        text: "No single probabilistic classifier catches 100% of attacks — and no security tool should claim it does. Combining independent deterministic and learned layers reduces blast radius even when one layer misses.",
      },
    ],
  },
  {
    slug: "ed25519-signed-hitl-receipts",
    title: "Out-of-Band Human Approvals with Ed25519 Signed Receipts",
    excerpt:
      "Why 'just ask the user to type yes in chat' is broken, and how Syrx binds dashboard approvals cryptographically to the exact tool name and arguments.",
    date: "24 December 2026",
    readTime: "5 min read",
    category: "Security",
    author: "Syrx Team",
    blocks: [
      {
        type: "p",
        text: "Approving a $50,000 transfer by looking for 'I approve' inside the same chat transcript is trivially spoofable by prompt injection. Worse, if the model changes one argument after approval, an unsigned boolean flag lets it execute the wrong action.",
      },
      { type: "h2", text: "Cryptographic action binding" },
      {
        type: "p",
        text: "In dashboard HITL mode, Syrx parks the risky tool call and creates a short-lived ticket in the out-of-band dashboard. When a human clicks Approve, the backend signs an Ed25519 receipt over the exact execution ID, session ID, tool name, argument hash, client nonce, and expiry timestamp.",
      },
      {
        type: "ul",
        items: [
          "If a single byte of the arguments changes, signature verification fails closed.",
          "Unapproved requests stay non-blocking — other safe queries in the same session keep moving.",
          "Expired tickets flush automatically after the approval window without executing the tool.",
        ],
      },
      {
        type: "code",
        title: "python",
        code: `agent = (
    Syrx(name="ops-agent", api_key=os.environ["SYRX_API_KEY"])
    .with_tools([delete_records, transfer_funds])
    .with_hitl(mode="dashboard", timeout_seconds=3600)
)`,
      },
    ],
  },
]

export function getPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug)
}
