import { StatusBadge } from "@/components/dashboard/StatusBadge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatMetric } from "@/lib/dashboard-format"

export function GapTable({
  rows,
  onOpen,
  action,
}: {
  rows: { code: string; pct: number | null; status: string; contributor: string | null }[]
  onOpen: (code: string) => void
  action?: (code: string) => React.ReactNode
}) {
  if (rows.length === 0) return null
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>CPL</TableHead>
          <TableHead className="text-right">% capaian</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Kontributor utama</TableHead>
          {action && <TableHead>Tindak lanjut</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.code}>
            <TableCell>
              <button type="button" className="font-mono underline" onClick={() => onOpen(row.code)}>
                {row.code}
              </button>
            </TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.pct)}</TableCell>
            <TableCell>
              <StatusBadge status={row.status} />
            </TableCell>
            <TableCell>{row.contributor ?? "—"}</TableCell>
            {action && <TableCell>{action(row.code)}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
