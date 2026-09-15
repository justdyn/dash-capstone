import { DatabaseIcon } from "lucide-react"

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <DatabaseIcon />
          </EmptyMedia>
          <EmptyTitle>No achievement data yet</EmptyTitle>
          <EmptyDescription>
            Import assessment scores and configure CPL–CPMK mapping to see
            attainment KPIs here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}
