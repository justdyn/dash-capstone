"use client"

import Link from "next/link"

import { ThresholdSettingsButton } from "@/components/dashboard/threshold-settings"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useFilters } from "@/hooks/use-filters"
import { useSession } from "@/hooks/use-session"
import { updateDashboardParams } from "@/lib/dashboard-format"

export function DataBanners({
  official,
  mappingStatus,
  formulaVersion,
  estimatedCourses,
  courseCount,
}: {
  official: boolean
  mappingStatus?: string | null
  formulaVersion?: string
  estimatedCourses?: string[]
  courseCount?: number
}) {
  const { user } = useSession()
  const { params } = useFilters()
  const admin = user?.role === "admin"
  const help = "Hubungi admin prodi untuk menetapkan data resmi."
  return (
    <>
      {mappingStatus === "ESTIMASI" ? (
        <Alert>
          <AlertTitle>Pemetaan ESTIMASI</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-1">
            <span>Angka ini belum memakai pemetaan resmi prodi{courseCount && estimatedCourses?.length
              ? ` (${estimatedCourses.length} dari ${courseCount} mata kuliah)`
              : ""}.</span>
            {estimatedCourses && estimatedCourses.length > 0 && <span>{estimatedCourses.join(", ")}</span>}
            {admin
              ? <Link className="font-medium underline underline-offset-4" href={`/?${updateDashboardParams(params, { tab: "peta", p_status: "ESTIMASI", cpl: "", cpl_course: "" })}`}>Atur di Peta CPL → Status pemetaan</Link>
              : <span>{help}</span>}
          </AlertDescription>
        </Alert>
      ) : null}
      {official ? null : (
        <Alert>
          <AlertTitle>Ambang belum resmi</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-1">
            <span>skor_min dan proporsi_min masih estimasi.</span>
            {admin ? <ThresholdSettingsButton resolution /> : <span>{help}</span>}
          </AlertDescription>
        </Alert>
      )}
      {formulaVersion ? (
        <p className="text-xs text-muted-foreground">
          Sumber: nilai impor Sim Kurikulum · formula <span className="font-mono">{formulaVersion}</span> · ambang{" "}
          {official ? "resmi" : "estimasi"} · pemetaan {mappingStatus ?? "—"} · dihitung saat dibuka (tanpa cache).
        </p>
      ) : null}
    </>
  )
}
