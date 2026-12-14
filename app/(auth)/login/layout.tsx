import type { ReactNode } from "react"

import { ThemeSwitcher } from "@/components/theme-switcher"

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <div className="fixed end-4 top-4 rounded-full bg-background text-foreground">
        <ThemeSwitcher />
      </div>
    </>
  )
}
