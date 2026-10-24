import { Suspense } from "react"

import { CplDrilldown } from "@/components/dashboard/cpl-drilldown"
import { Skeleton } from "@/components/ui/skeleton"

export default function CplPage() {
  return (
    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
      <CplDrilldown />
    </Suspense>
  )
}
