import type { Metadata } from "next"
import Link from "next/link"

import { CONTACT_EMAIL } from "@/components/brand"
import { LegalBlock, LegalShell, type LegalSection } from "@/components/legal/legal-shell"

export const metadata: Metadata = {
  title: "Privacy Policy · Syrx",
  description:
    "How Syrx collects, uses, protects, and deletes personal data across the website, dashboard, SDK, and hosted proxy.",
}

const SECTIONS: LegalSection[] = [
  { id: "who-we-are", title: "1. Who we are & scope" },
  { id: "what-we-collect", title: "2. What we collect & why" },
  { id: "how-we-use", title: "3. How we use data & consent" },
  { id: "cookies", title: "4. Cookies & browser storage" },
  { id: "sharing", title: "5. Service providers & sharing" },
  { id: "retention", title: "6. Retention & deletion" },
  { id: "security", title: "7. Security & breach response" },
  { id: "rights", title: "8. Your privacy rights" },
  { id: "children", title: "9. Children (under 18)" },
  { id: "customer-data", title: "10. Data about your own users" },
  { id: "contact", title: "11. Grievance officer & changes" },
]

const COLLECTION_ROWS = [
  [
    "Account details",
    "Name, email address, and salted password hash. With Google sign-in: name, email, and Google account ID.",
    "Create your account and authenticate you.",
  ],
  [
    "Sign-in security",
    "Encrypted two-factor authentication (TOTP) secrets and optional enterprise SSO configuration.",
    "Protect your account against unauthorized access.",
  ],
  [
    "Workspace setup",
    "Workspaces, projects, policies, rules, and hashed API keys.",
    "Operate Syrx according to your configuration.",
  ],
  [
    "Agent activity (default metadata mode)",
    "Tool names, timestamps, allow/block/park decisions, risk levels, IDs, and content hashes.",
    "Display audit trails and analytics in your dashboard.",
  ],
  [
    "Approval requests (HITL)",
    "Shortened action preview with secrets masked, prompt excerpt (up to 240 characters), approver identity, email, and decision reason.",
    "Let a human reviewer approve or deny a held tool call.",
  ],
  [
    "Security audit logs",
    "IP address, user agent, timestamps of failed sign-ins, and security events.",
    "Detect, investigate, and prevent abuse.",
  ],
  [
    "Messages to us",
    "Information you include in emails or contact form submissions.",
    "Respond to support, sales, or legal requests.",
  ],
  [
    "Home page demo",
    "Text entered into the interactive demo, forwarded to an AI provider to generate a response.",
    "Demonstrate how Syrx screens requests.",
  ],
]

const SUBPROCESSORS = [
  ["Vercel", "Website & frontend hosting"],
  ["Render", "Application backend & API hosting"],
  ["MongoDB Atlas", "Primary cloud database"],
  ["Microsoft Azure", "Hosted Syrx Proxy infrastructure"],
  ["Resend / Brevo", "Transactional account emails (verification, password reset)"],
  ["Google", "Optional Sign in with Google (only if you choose it)"],
  ["Groq", "Inference for the public home page demo only"],
]

export default function PrivacyPage() {
  return (
    <LegalShell
      badge="Legal"
      title="Privacy Policy"
      lastUpdated="31 December 2026"
      summary={[
        "We collect only what we need to run your account and protect your AI agents.",
        "By default, the SDK sends metadata only — not raw prompts, tool inputs, or tool results. Approval requests include a short masked preview.",
        "If you run the open-source SDK without a Syrx API key, it sends nothing to our servers.",
        "We never sell personal data, show ads, use tracking cookies, or train AI models on your data.",
        "You can ask to access, correct, or delete your data at any time. Syrx is strictly for users aged 18+.",
      ]}
      sections={SECTIONS}
    >
      <LegalBlock id="who-we-are" title="1. Who we are & scope">
        <p>
          Syrx is operated from <strong>Thane, Maharashtra, India</strong> (“we”, “us”, “our”).
          You can contact us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        <p>
          This Privacy Policy covers the Syrx website, dashboard, cloud APIs connected to{" "}
          <code className="type-mono text-ink">syrx-security-sdk</code>, and our hosted proxy. If
          you run the open-source SDK locally without configuring a Syrx API key, no data is
          transmitted to our servers.
        </p>
      </LegalBlock>

      <LegalBlock id="what-we-collect" title="2. What we collect & why">
        <div className="overflow-x-auto rounded-2xl ring-1 ring-hairline">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline bg-surface-2 text-ink">
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">What it includes</th>
                <th className="px-4 py-3 font-medium">Why we need it</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-canvas text-body">
              {COLLECTION_ROWS.map(([category, includes, why]) => (
                <tr key={category} className="align-top">
                  <td className="px-4 py-3 font-medium text-ink">{category}</td>
                  <td className="px-4 py-3">{includes}</td>
                  <td className="px-4 py-3">{why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          If you explicitly opt into <strong>“full” data mode</strong> in the SDK, or route
          requests through our <strong>hosted proxy</strong>, the content of those requests passes
          through our servers solely to evaluate and enforce security policies. Please do not enter
          personal or confidential information into the public home page demo.
        </p>
      </LegalBlock>

      <LegalBlock id="how-we-use" title="3. How we use data & consent">
        <p>
          We use personal data only to provide and secure Syrx, send essential account emails
          (verification, password resets, security alerts), respond to inquiries, process payments
          for paid plans, and comply with legal obligations.
        </p>
        <p>
          When you create an account, you consent to this processing. You may withdraw your consent
          at any time by emailing{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          , after which we will close your account and delete eligible data. Withdrawal does not
          affect processing carried out prior to withdrawal.
        </p>
        <p>
          <strong>We never sell personal data</strong>, never serve third-party ads, and never use
          your data or prompts to train AI models.
        </p>
      </LegalBlock>

      <LegalBlock id="cookies" title="4. Cookies & browser storage">
        <p>
          We use strictly necessary cookies and local browser storage only: session authentication
          cookies, a CSRF protection cookie to prevent forged requests, and local storage for your
          selected theme (light/dark) and active workspace. We do not use advertising, profiling,
          or cross-site tracking cookies.
        </p>
      </LegalBlock>

      <LegalBlock id="sharing" title="5. Service providers & sharing">
        <p>
          We share personal data only with trusted infrastructure providers bound by contract to
          process it strictly on our instructions:
        </p>
        <div className="overflow-x-auto rounded-2xl ring-1 ring-hairline">
          <table className="w-full min-w-[26rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline bg-surface-2 text-ink">
                <th className="px-4 py-3 font-medium">Provider</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-canvas text-body">
              {SUBPROCESSORS.map(([name, purpose]) => (
                <tr key={name}>
                  <td className="px-4 py-3 font-medium text-ink">{name}</td>
                  <td className="px-4 py-3">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          When you use the hosted proxy, your request is also forwarded to the upstream AI provider
          you select (such as OpenAI, Groq, Anthropic, Google, or NVIDIA). If your organization uses
          single sign-on (SSO), sign-in assertions are exchanged with your identity provider. We may
          disclose data if required by law or lawful authority, or to a successor entity in a
          merger, acquisition, or asset transfer under equivalent protections.
        </p>
        <p>
          Some service providers store or process data outside India, subject to contractual
          safeguards and applicable data transfer laws.
        </p>
        <p>
          Our use of information received from Google APIs adheres to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-4"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
      </LegalBlock>

      <LegalBlock id="retention" title="6. Retention & deletion">
        <ul className="list-disc space-y-1.5 pl-6">
          <li>
            <strong>Account, setup, activity, and approvals:</strong> retained while your account
            is active, or until you request deletion.
          </li>
          <li>
            <strong>Security audit logs:</strong> retained for up to <strong>1 year</strong> for
            abuse prevention and incident investigation.
          </li>
          <li>
            <strong>Verification & password-reset tokens:</strong> expire automatically and are
            purged shortly thereafter.
          </li>
        </ul>
        <p>
          When you request account deletion, we delete your personal data within{" "}
          <strong>30 days</strong>, retaining only records we are legally required to keep.
        </p>
      </LegalBlock>

      <LegalBlock id="security" title="7. Security & breach response">
        <p>
          We protect data using industry-standard safeguards including hashed passwords and API
          keys, encrypted TOTP secrets, HTTPS/TLS encryption in transit, and least-privilege access
          controls. However, no online service or AI system is 100% immune to compromise. As noted
          in our{" "}
          <Link href="/terms#no-guarantee" className="text-ink underline underline-offset-4">
            Terms of Service
          </Link>
          , you remain responsible for securing your own agent, credentials, and upstream systems.
        </p>
        <p>
          If a confirmed breach affects personal data stored on Syrx systems, we will notify
          affected users and relevant authorities as required by applicable law.
        </p>
      </LegalBlock>

      <LegalBlock id="rights" title="8. Your privacy rights">
        <p>Depending on your location (including under India’s DPDP Act 2023), you may:</p>
        <ul className="list-disc space-y-1.5 pl-6">
          <li>Access a summary of personal data we hold about you and who we shared it with;</li>
          <li>Correct, complete, or update inaccurate data;</li>
          <li>Request deletion of your personal data;</li>
          <li>Withdraw your consent at any time;</li>
          <li>Nominate another individual to exercise rights on your behalf in case of death or incapacity;</li>
          <li>File a grievance with us, and if unresolved, escalate to the Data Protection Board of India.</li>
        </ul>
        <p>
          To exercise any right, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>{" "}
          from your registered account email. We respond within <strong>30 days</strong>. If you
          would like this policy translated into another Indian language, contact us.
        </p>
      </LegalBlock>

      <LegalBlock id="children" title="9. Children (under 18)">
        <p>
          Syrx is not intended for anyone under the age of <strong>18</strong>. We do not knowingly
          collect personal data from children. If you believe a minor has submitted data to us,
          email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>{" "}
          and we will promptly delete it.
        </p>
      </LegalBlock>

      <LegalBlock id="customer-data" title="10. Data about your own users">
        <p>
          When your AI agent sends us information about your own customers, staff, or third
          parties, you act as the data fiduciary/controller and we process it strictly on your
          behalf. You are responsible for giving those individuals notice and obtaining any
          required consent or lawful basis. See the{" "}
          <Link href="/terms#data" className="text-ink underline underline-offset-4">
            data processing terms
          </Link>{" "}
          in our Terms of Service. If you are an end user of a customer’s agent, please contact
          that organization directly.
        </p>
      </LegalBlock>

      <LegalBlock id="contact" title="11. Grievance officer & changes">
        <p>
          <strong>Grievance Officer:</strong> Syrx Grievance Desk ·{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          . We acknowledge complaints within <strong>48 hours</strong> and resolve them within{" "}
          <strong>one month</strong>.
        </p>
        <p>
          We may update this Privacy Policy periodically and will update the “Last updated” date
          above. For significant changes, we will also notify account holders by email.
        </p>
      </LegalBlock>
    </LegalShell>
  )
}
