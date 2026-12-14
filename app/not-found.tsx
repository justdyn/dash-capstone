import Link from "next/link"

import { ThemeSwitcher } from "@/components/theme-switcher"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-14">
      <div className="fixed end-4 top-4">
        <ThemeSwitcher />
      </div>
      <div className="flex flex-col items-center gap-4 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
        <Button asChild variant="outline">
          <Link href="/">Kembali ke dasbor</Link>
        </Button>
      </div>
    </main>
  )
}
