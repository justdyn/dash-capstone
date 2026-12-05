"use client"

import { impactText } from "@/components/followups/FollowupPanel"
import { StatusBadge } from "@/components/dashboard/StatusBadge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import { formatMetric } from "@/lib/dashboard-format"
import type { Followup, FollowupEvaluation, MetricParams, UnitMetric } from "@/lib/types"

/** PPEPP (Penetapan → Pelaksanaan → Evaluasi → Pengendalian → Peningkatan) for one CPL in one course. */
export function PpeppSummary({
  code,
  course,
  unit,
  params,
  mappingStatus,
  followups,
}: {
  code: string
  course: string
  unit: UnitMetric | null
  params: MetricParams
  mappingStatus: string
  followups: Followup[]
}) {
  const latest = followups.find((f) => f.status === "SELESAI") ?? followups[0] ?? null
  const evaluation = useApi<FollowupEvaluation>(latest ? `/api/v1/followups/${latest.id}/evaluation` : null)
  const steps: [string, React.ReactNode][] = [
    [
      "Penetapan",
      <>
        {code} dipetakan ke {course} (pemetaan {mappingStatus}); ambang skor ≥ {params.skor_min}, proporsi ≥{" "}
        {formatMetric(params.proporsi_min * 100, 0)}% ({params.is_official ? "resmi" : "estimasi"}).
      </>,
    ],
    ["Pelaksanaan", <>{unit ? `${unit.n} mahasiswa dinilai lewat komponen yang dipetakan.` : "Belum ada nilai."}</>],
    [
      "Evaluasi",
      unit ? (
        <>
          {formatMetric(unit.pct_capai)}% mencapai ambang · <StatusBadge status={unit.status} /> (LED C.2 butir 2.3.B)
        </>
      ) : (
        "—"
      ),
    ],
    [
      "Pengendalian",
      <>
        {followups.length
          ? `${followups.length} tindak lanjut (${followups.filter((f) => f.status === "OPEN").length} terbuka) (butir 2.4.B)`
          : "Belum ada tindak lanjut (butir 2.4.B)."}
      </>,
    ],
    [
      "Peningkatan",
      <>
        {latest ? `${impactText(evaluation.data)}${latest.catatan_peningkatan ? ` · ${latest.catatan_peningkatan}` : ""}` : "—"}{" "}
        (butir 2.5.B)
      </>,
    ],
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ringkasan PPEPP</CardTitle>
        <CardDescription>Siklus mutu CPL ini pada mata kuliah terpilih. Bahan narasi LED, bukan isian otomatis.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-2 text-sm">
          {steps.map(([label, body]) => (
            <li key={label} className="grid grid-cols-[7rem_1fr] gap-2">
              <span className="font-medium">{label}</span>
              <span className="text-muted-foreground">{body}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
