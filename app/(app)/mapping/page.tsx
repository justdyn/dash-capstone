"use client"

import * as React from "react"

import { fetchCourseMapping, fetchMe, getToken, seedDefaultMapping } from "@/lib/api"
import type { CourseMapping, User } from "@/lib/types"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"

const DEFAULT_COURSE = "SI2514024"

export default function MappingPage() {
  const [user, setUser] = React.useState<User | null>(null)
  const [mapping, setMapping] = React.useState<CourseMapping | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(true)
  const [seeding, setSeeding] = React.useState(false)
  const [seedNote, setSeedNote] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      const token = getToken()
      if (!token) {
        if (!cancelled) {
          setPending(false)
          setError("Masuk untuk melihat pemetaan.")
        }
        return
      }
      if (!cancelled) setError(null)
      try {
        const me = await fetchMe(token)
        const next = await fetchCourseMapping(token, DEFAULT_COURSE)
        if (cancelled) return
        setUser(me)
        setMapping(next)
      } catch (e) {
        if (cancelled) return
        setMapping(null)
        setError(e instanceof Error ? e.message : "Gagal memuat pemetaan")
      } finally {
        if (!cancelled) setPending(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function onSeed() {
    const token = getToken()
    if (!token) return
    setSeeding(true)
    setSeedNote(null)
    setError(null)
    try {
      const result = await seedDefaultMapping(token)
      setSeedNote(
        `Tersimpan ${result.cpl_count} CPL, ${result.cpmk_count} CPMK, ${result.sub_cpmk_count} sub-CPMK. Terhubung ${result.components_linked} kolom impor.`
      )
      setMapping(await fetchCourseMapping(token, DEFAULT_COURSE))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyebarkan")
    } finally {
      setSeeding(false)
    }
  }

  if (pending) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Spinner />
        Memuat pemetaan…
      </div>
    )
  }

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Pemetaan</h1>
        <p className="text-sm text-muted-foreground">
          CPL–CPMK–sub-CPMK untuk {DEFAULT_COURSE}. Seed capstone sampai unggah spreadsheet prodi.
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Gagal memuat</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {seedNote ? (
        <Alert>
          <AlertTitle>Seed diterapkan</AlertTitle>
          <AlertDescription>{seedNote}</AlertDescription>
        </Alert>
      ) : null}

      {user?.role === "admin" ? (
        <div>
          <Button disabled={seeding} onClick={() => void onSeed()}>
            {seeding ? <Spinner data-icon="inline-start" /> : null}
            Muat seed capstone
          </Button>
        </div>
      ) : null}

      {!mapping?.cpmks.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Belum ada pemetaan</CardTitle>
            <CardDescription>
              Admin dapat memuat seed Pemrograman Web, lalu impor ulang Excel untuk mengaitkan kolom Sim Kur.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        mapping.cpmks.map((cpmk) => (
          <Card key={cpmk.id}>
            <CardHeader>
              <CardTitle className="text-lg">{cpmk.code}</CardTitle>
              <CardDescription>{cpmk.title}</CardDescription>
              <div className="flex flex-wrap gap-2 pt-2">
                {cpmk.cpl_contributions.map(({ cpl, weight }) => (
                  <Badge key={cpl.id} variant="outline">
                    {cpl.code}
                    {weight != null ? ` (${weight})` : ""}
                  </Badge>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2">
                {cpmk.sub_cpmks.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2 last:border-0"
                  >
                    <span className="text-sm">{sub.title}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {sub.code}
                      {sub.simkur_code ? ` · Sim Kur ${sub.simkur_code}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
