import { Badge } from "@/components/ui/badge"
import { statusLabel } from "@/lib/dashboard-format"

export const statusTone: Record<string, string> = {
  TERCAPAI: "text-success",
  SELESAI: "text-success",
  BELUM: "text-destructive",
  "Lewat target": "text-destructive",
  ESTIMASI: "text-warning",
  OPEN: "text-warning",
}

export function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    BELUM: "Di bawah ambang",
    OPEN: "Terbuka",
    SELESAI: "Selesai",
    DIBATALKAN: "Dibatalkan",
  }
  return (
    <Badge variant="outline" className={statusTone[status] ? `border-current/40 ${statusTone[status]}` : undefined}>
      {labels[status] ?? statusLabel(status)}
    </Badge>
  )
}
