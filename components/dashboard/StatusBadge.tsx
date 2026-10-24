import { AlertCircleIcon, CheckIcon, MinusIcon } from "lucide-react"

import { statusLabel } from "@/lib/dashboard-format"

export function StatusBadge({ status }: { status: string }) {
  const Icon =
    status === "TERCAPAI" ? CheckIcon : status === "BELUM" ? AlertCircleIcon : MinusIcon
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Icon className="h-4 w-4" aria-hidden />
      {statusLabel(status)}
    </span>
  )
}
