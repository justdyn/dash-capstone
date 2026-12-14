"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useSession } from "@/hooks/use-session"

export default function LoginPage() {
  const { user, loading, signIn } = useSession()
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)

  React.useEffect(() => {
    if (!loading && user) router.replace("/")
  }, [loading, user, router])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk")
    } finally {
      setPending(false)
    }
  }

  if (loading || user) {
    return (
      <div className="flex h-dvh items-center justify-center p-4">
        <p className="text-sm text-muted-foreground">Memuat…</p>
      </div>
    )
  }

  return (
    <div className="grid min-h-dvh justify-center p-2 lg:grid-cols-2">
      {/* Brand panel — hidden below lg, right side in grid */}
      <div className="relative order-2 hidden h-full rounded-3xl bg-primary lg:flex">
        <div className="absolute top-10 flex flex-col gap-1 px-10 text-primary-foreground">
          <Image
            src="/logo/logo.png"
            alt="Sistem Informasi"
            width={256}
            height={256}
            className="size-64 shrink-0 rounded-lg"
          />
          <p className="font-medium text-2xl tracking-tight">dash-capstone</p>
          <p className="text-sm">Pengukuran CPL dan CPMK terhadap hasil kurikulum.</p>
        </div>
        <div className="absolute bottom-10 flex w-full justify-between px-10">
          <div className="flex-1 flex flex-col gap-1 text-primary-foreground">
            <p className="font-medium">Siap memulai?</p>
            <p className="text-sm">Impor nilai Sim Kurikulum lalu agregasi CPL–CPMK.</p>
          </div>
          <Separator orientation="vertical" className="mx-3 h-auto! bg-primary-foreground/35" />
          <div className="flex-1 flex flex-col gap-1 text-primary-foreground">
            <p className="font-medium">Butuh bantuan?</p>
            <p className="text-sm">Periksa dokumentasi atau hubungi tim.</p>
          </div>
        </div>
      </div>

      {/* Form column */}
      <div className="relative order-1 flex h-full items-center justify-center px-4 py-14">
        <div className="w-full sm:w-[350px]">
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">Masuk</h1>
              <p className="text-sm text-muted-foreground">Dasbor CPL–CPMK. Masuk untuk melanjutkan.</p>
            </div>
            <FieldGroup className="flex flex-col gap-4">
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={error ? true : undefined}
                />
              </Field>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="password">Kata sandi</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={error ? true : undefined}
                />
              </Field>
              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Masuk…" : "Masuk"}
              </Button>
            </FieldGroup>
          </form>
        </div>
      </div>
    </div>
  )
}
