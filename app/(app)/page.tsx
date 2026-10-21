import { DatabaseIcon } from "lucide-react"
import { selectedCplCodes, unmetCplCodes } from "@/lib/cpl-filter"

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export default function DashboardPage() {
  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dasbor</h1>
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <DatabaseIcon />
          </EmptyMedia>
          <EmptyTitle>Belum ada data pencapaian</EmptyTitle>
          <EmptyDescription>
            Impor nilai penilaian dan konfigurasi pemetaan CPL–CPMK untuk melihat
            indikator pencapaian di sini.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}
