import { Suspense } from "react"

import { DashboardPage as Dashboard } from "@/components/dashboard/dashboard-page"
import { ProgramSkeleton } from "@/components/dashboard/program-summary"

export default function DashboardPage() {
  return (
    <Suspense fallback={<ProgramSkeleton />}>
      <Dashboard />
    </Suspense>
  )
}
