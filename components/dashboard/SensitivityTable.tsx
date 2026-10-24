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
import type { SensitivityResp } from "@/lib/types"

export function SensitivityTable({ data }: { data: SensitivityResp }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>skor_min</TableHead>
          <TableHead className="text-right">% capaian</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.rows.map((row) => (
          <TableRow key={row.skor_min}>
            <TableCell className="font-mono">{row.skor_min}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.pct_capai)}</TableCell>
            <TableCell>
              <StatusBadge status={row.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
