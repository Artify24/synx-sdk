import type { Metadata } from "next"

import { AppShell } from "@/components/app/app-shell"
import { AuthProvider } from "@/components/app/auth-provider"

export const metadata: Metadata = {
  title: { default: "Overview", template: "%s · Syrx" },
  robots: { index: false, follow: false },
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppShell>{children}</AppShell>
    </AuthProvider>
  )
}
