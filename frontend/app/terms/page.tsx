import type { Metadata } from "next"
import Link from "next/link"

import { CONTACT_EMAIL, PYPI_URL, REPO_URL } from "@/components/brand"
import { LegalBlock, LegalShell, type LegalSection } from "@/components/legal/legal-shell"

export const metadata: Metadata = {
  title: "Terms of Service · Syrx",
  description:
    "Terms of Service, shared-responsibility security disclaimers, data processing terms, and liability limits for Syrx.",
}

const SECTIONS: LegalSection[] = [
  { id: "agreeing", title: "1. Agreeing to these terms" },
  { id: "service", title: "2. The service & open-source license" },
  { id: "account", title: "3. Your account & API keys" },
  { id: "acceptable-use", title: "4. Acceptable use & prohibited data" },
  { id: "no-guarantee", title: "5. No guarantee & shared responsibility" },
  { id: "billing", title: "6. Plans, payment & refunds" },
  { id: "data", title: "7. Data ownership & processing terms" },
  { id: "availability", title: "8. Availability, changes & force majeure" },
  { id: "termination", title: "9. Suspension & termination" },
  { id: "ip", title: "10. Intellectual property & feedback" },
  { id: "warranty", title: "11. Disclaimer of warranties" },
  { id: "liability", title: "12. Limitation of liability" },
  { id: "indemnity", title: "13. Indemnification" },
  { id: "law", title: "14. Governing law & disputes" },
  { id: "contact", title: "15. Grievance officer, changes & general" },
]

export default function TermsPage() {
  return (
    <LegalShell
      badge="Legal"
      title="Terms of Service"
      lastUpdated="31 December 2026"
      summary={[
        "You must be 18 or older to create an account or use Syrx.",
        "Syrx is a defense-in-depth security layer — it cannot guarantee prevention of every attack, mistake, or data leak, even when enabled. You remain responsible for your agent.",
        "Your data stays yours. We process it only to run, secure, and support the service.",
        "Do not use Syrx to break the law, attack others, or send restricted sensitive data without written agreement.",
        "You can stop using Syrx and close your account at any time.",
      ]}
      sections={SECTIONS}
    >
      <LegalBlock id="agreeing" title="1. Agreeing to these terms">
        <p>
          These Terms of Service (“Terms”) form a binding agreement between you and{" "}
          <strong>Syrx</strong>, operating from <strong>Thane, Maharashtra, India</strong> (“Syrx”,
          “we”, “us”, “our”). By creating an account, accessing the website, or using any Syrx
          cloud service, you agree to be bound by these Terms and acknowledge our{" "}
          <Link href="/privacy" className="text-ink underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
        <p>
          You must be at least <strong>18 years old</strong> and legally able to enter into a
          binding contract. If you use Syrx on behalf of a company, team, or other organization, you
          represent that you have authority to bind that entity to these Terms, in which case “you”
          includes that entity.
        </p>
      </LegalBlock>

      <LegalBlock id="service" title="2. The service & open-source license">
        <p>
          Syrx provides runtime security checks, policy evaluation, human-in-the-loop (HITL)
          approvals, observability, and proxy controls for AI agents. These Terms govern the Syrx
          website, dashboard, cloud APIs, and hosted proxy (“Service”).
        </p>
        <p>
          The open-source Python SDK (
          <a
            href={PYPI_URL}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-4"
          >
            syrx-security-sdk
          </a>
          ) and public repository on{" "}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-4"
          >
            GitHub
          </a>{" "}
          are licensed to you under the MIT License. Nothing in these Terms reduces your rights
          under that license when you run the open-source code independently.
        </p>
      </LegalBlock>

      <LegalBlock id="account" title="3. Your account & API keys">
        <p>
          You agree to provide accurate account information and keep it up to date. You are
          responsible for keeping your login credentials, two-factor authentication devices,
          signing keys, and API keys strictly confidential.
        </p>
        <p>
          Notify us promptly at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>{" "}
          if you suspect any unauthorized access, key exposure, or compromise. You remain
          responsible for all activity occurring under your account and API keys before we are
          notified and have a reasonable opportunity to act.
        </p>
      </LegalBlock>

      <LegalBlock id="acceptable-use" title="4. Acceptable use & prohibited data">
        <p>You must not, and must not allow others using your account to:</p>
        <ul className="list-disc space-y-1.5 pl-6">
          <li>Violate any applicable law, regulation, contract, or third-party right.</li>
          <li>
            Probe, attack, overload, reverse-engineer hosted services, or attempt unauthorized
            access to Syrx systems or any third-party system.
          </li>
          <li>
            Bypass rate limits, authentication, billing, or plan quotas, or resell/sublicense the
            hosted Service without our written permission.
          </li>
          <li>
            Use the Service to build a competing hosted security product by benchmarking or
            scraping non-public components without permission.
          </li>
          <li>
            Submit data you lack the legal right to share, personal data of children under 18, or
            payment card numbers (PCI), government ID numbers, biometric identifiers, or protected
            health information (PHI) unless we have expressly agreed in writing.
          </li>
        </ul>
      </LegalBlock>

      <LegalBlock id="no-guarantee" title="5. No guarantee & shared responsibility">
        <p>
          <strong>Important:</strong> AI models and automated security classifiers are
          probabilistic. Syrx is one defense-in-depth layer — it reduces risk, but{" "}
          <strong>it cannot catch every attack, vulnerability, bypass, or mistake</strong>, and it
          may occasionally block legitimate requests (false positives) or allow harmful ones (false
          negatives).
        </p>
        <p>
          <strong>
            Even when Syrx is enabled, properly configured, and running normally, we are not
            responsible or liable if your AI agent, prompt, tool, model provider, integration, or
            infrastructure leaks, exposes, exfiltrates, corrupts, or transmits data without
            authorization, or performs any harmful, illegal, or unintended action.
          </strong>
        </p>
        <p>
          You remain solely responsible for: (a) how you design, prompt, and deploy your agent; (b)
          least-privilege access, IAM permissions, credentials, and network controls given to your
          agent and tools; (c) the policies, rules, thresholds, and mode (<code>monitor</code> vs{" "}
          <code>enforce</code>) you configure; (d) human approvals and oversight; (e) backups and
          incident response; and (f) verifying that your deployment complies with applicable laws
          and industry standards. Syrx does not guarantee regulatory compliance or make any agent
          “safe” for unsupervised high-stakes use (such as medical, financial, safety-critical, or
          legal decisions).
        </p>
      </LegalBlock>

      <LegalBlock id="billing" title="6. Plans, payment & refunds">
        <p>
          Syrx offers a free tier and paid plans. Current features, request allowances, and overage
          rates are displayed on the pricing section of our website. Paid plans are billed in
          advance on a recurring cycle unless otherwise stated in an order form.
        </p>
        <p>
          Usage exceeding a paid plan’s monthly allowance may be billed as overage at the published
          rate. We will provide at least <strong>30 days’ advance notice</strong> before increasing
          the price of an active paid plan.
        </p>
        <p>
          You may cancel at any time by writing to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          . Cancellation stops future renewals, and paid access continues through the end of the
          already-paid billing period. Fees are non-refundable for partial periods except where
          required by law or where we materially failed to provide the Service.
        </p>
      </LegalBlock>

      <LegalBlock id="data" title="7. Data ownership & processing terms">
        <p>
          You retain all ownership rights in the data, configurations, rules, and agent logs you
          submit to Syrx (“Customer Data”). You grant us a limited, non-exclusive license to host,
          process, transmit, and secure Customer Data solely as needed to provide, maintain,
          protect, and support the Service. Our{" "}
          <Link href="/privacy" className="text-ink underline underline-offset-4">
            Privacy Policy
          </Link>{" "}
          explains how personal data is handled.
        </p>
        <p>
          To the extent Customer Data includes personal data of your end users or personnel, we act
          as a data processor (service provider) on your behalf and will:
        </p>
        <ul className="list-disc space-y-1.5 pl-6">
          <li>Process it only on your documented instructions and to operate the Service;</li>
          <li>Maintain reasonable technical and organizational security safeguards;</li>
          <li>
            Engage only the sub-processors listed in the Privacy Policy under written data
            protection obligations;
          </li>
          <li>
            Notify you without undue delay after becoming aware of a confirmed personal data breach
            affecting Customer Data held on Syrx systems and cooperate with statutory reporting;
          </li>
          <li>
            Provide reasonable assistance with data subject requests (access, correction, deletion)
            that you cannot fulfill directly; and
          </li>
          <li>
            Delete Customer Data within 30 days after account closure unless retention is required
            by law or legitimate security logging obligations.
          </li>
        </ul>
        <p>
          You represent and warrant that you have provided all required notices and obtained all
          consents or lawful bases needed to share Customer Data with Syrx, including for
          cross-border processing where applicable.
        </p>
      </LegalBlock>

      <LegalBlock id="availability" title="8. Availability, changes & force majeure">
        <p>
          We strive to keep Syrx reliable and secure, but we do not guarantee uninterrupted,
          error-free, or latency-free operation unless expressly committed in a separate written SLA.
          We may update, modify, or discontinue features and will give reasonable notice before
          making material breaking changes to paid plans.
        </p>
        <p>
          Neither party is liable for delays or failures caused by events beyond its reasonable
          control, including internet or cloud provider outages, DDoS attacks, upstream LLM
          provider failures, natural disasters, war, labor disputes, or government actions.
        </p>
      </LegalBlock>

      <LegalBlock id="termination" title="9. Suspension & termination">
        <p>
          You may close your account at any time by emailing{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          . We may suspend or terminate access if you materially breach these Terms, fail to pay
          overdue amounts, or create a security, legal, or operational risk to Syrx or other users.
          Where reasonably practicable, we will notify you before taking action.
        </p>
        <p>
          Sections relating to ownership, confidentiality, no-guarantee/shared responsibility,
          warranties, limitation of liability, indemnification, and governing law survive
          termination.
        </p>
      </LegalBlock>

      <LegalBlock id="ip" title="10. Intellectual property & feedback">
        <p>
          Except for Customer Data and open-source components governed by their respective licenses,
          Syrx and its licensors own all rights, title, and interest in the Service, dashboard,
          branding, trademarks, documentation, and proprietary models. If you share optional
          feedback or suggestions, you grant us a perpetual, royalty-free right to use them to
          improve Syrx without obligation to you.
        </p>
      </LegalBlock>

      <LegalBlock id="warranty" title="11. Disclaimer of warranties">
        <p>
          To the fullest extent permitted by applicable law, the Service is provided{" "}
          <strong>“as is”</strong> and <strong>“as available”</strong>, without warranties of any
          kind — express, implied, or statutory — including implied warranties of merchantability,
          fitness for a particular purpose, non-infringement, security, accuracy, or uninterrupted
          availability.
        </p>
      </LegalBlock>

      <LegalBlock id="liability" title="12. Limitation of liability">
        <p>
          To the fullest extent permitted by applicable law, Syrx and its founders, employees,
          affiliates, and suppliers will <strong>not</strong> be liable for any indirect,
          incidental, special, punitive, or consequential damages, or for any loss of profits,
          revenue, goodwill, business opportunities, or data — including damages resulting from
          unauthorized access, prompt injection, agent misuse, or data leaks — even if advised of
          the possibility of such damages.
        </p>
        <p>
          Our total aggregate liability for all claims arising out of or relating to these Terms or
          the Service is limited to the <strong>greater of</strong>: (a) the total fees you paid to
          Syrx in the <strong>12 months</strong> immediately preceding the event giving rise to the
          claim, or (b) <strong>₹5,000</strong>. Nothing in these Terms excludes liability that
          cannot legally be excluded or limits mandatory consumer rights under applicable law.
        </p>
      </LegalBlock>

      <LegalBlock id="indemnity" title="13. Indemnification">
        <p>
          To the extent permitted by law, you agree to defend, indemnify, and hold harmless Syrx and
          its affiliates, founders, and personnel from any third-party claim, demand, loss, fine,
          or reasonable legal expense arising from: (a) Customer Data you submit; (b) actions,
          outputs, or data leaks of your AI agents, tools, or applications; (c) your breach of
          these Terms or applicable law; or (d) infringement of any third-party right by your
          configuration or content.
        </p>
      </LegalBlock>

      <LegalBlock id="law" title="14. Governing law & disputes">
        <p>
          These Terms are governed by the laws of <strong>India</strong>, without regard to
          conflict-of-law principles. Before starting formal proceedings, please contact us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>{" "}
          so we can try to resolve the dispute in good faith within 30 days.
        </p>
        <p>
          If unresolved, the competent courts in <strong>Thane, Maharashtra, India</strong> shall
          have exclusive jurisdiction, without affecting mandatory consumer protection rights that
          apply in your country or state.
        </p>
      </LegalBlock>

      <LegalBlock id="contact" title="15. Grievance officer, changes & general">
        <p>
          <strong>Grievance Officer:</strong> Syrx Grievance Desk ·{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          . In accordance with applicable Indian law (IT Act 2000 & DPDP Act 2023), we acknowledge
          complaints within <strong>48 hours</strong> and aim to resolve them within{" "}
          <strong>one month</strong>.
        </p>
        <p>
          We may update these Terms from time to time by updating the date at the top of this page.
          For material changes, we will notify account holders by email before they take effect.
          Continued use after the effective date constitutes acceptance; if you disagree, stop
          using the Service and close your account.
        </p>
        <p>
          If any provision of these Terms is held unenforceable, the remaining provisions stay in
          full force. Our failure to enforce a right does not waive it. You may not assign these
          Terms without our written consent; we may assign them as part of a merger, acquisition,
          or sale of assets under the same protections. These Terms and the Privacy Policy form the
          entire agreement between us regarding the Service.
        </p>
      </LegalBlock>
    </LegalShell>
  )
}
