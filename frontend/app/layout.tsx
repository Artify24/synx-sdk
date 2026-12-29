import type { Metadata, Viewport } from "next"
import { Instrument_Sans, Inter, JetBrains_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"

import "./globals.css"
import { GlowField } from "@/components/motion/glow"
import { Providers } from "@/components/providers"
import { cn } from "@/lib/utils"

/** Product UI: the dashboard and the account pages. Optical sizes tighten big text. */
const inter = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
})

/** Marketing: the landing page and the wordmark. */
const instrument = Instrument_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-instrument",
  display: "swap",
})

/** IDs, code and timestamps. */
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "Syrx: tool-call security for AI agents",
    template: "%s · Syrx",
  },
  description:
    "Syrx checks each tool call your AI agent makes before it runs — via the Python SDK, drop-in Wrapper, or OpenAI-compatible Proxy. Routine calls pass, risky ones wait for a person, and every decision comes back signed.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "Syrx: tool-call security for AI agents",
    description:
      "Protect AI agents via SDK, Wrapper, or Proxy. Dynamic tool minimization, local injection screening, and Ed25519-signed approval receipts.",
    type: "website",
    images: [{ url: "/syrx-logo.png", width: 1392, height: 454, alt: "SYRX" }],
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f3ef" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f0c" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(inter.variable, instrument.variable, jetbrains.variable, "font-sans antialiased")}
    >
      <head>
        {/* Lets CSS hide entrance targets only when JS will reveal them. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <GlowField />
        <Analytics />
      </body>
    </html>
  )
}
