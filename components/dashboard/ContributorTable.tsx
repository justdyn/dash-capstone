import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatMetric } from "@/lib/dashboard-format"
import type { Contributor } from "@/lib/types"

export function ContributorTable({ rows }: { rows: Contributor[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sub-CPMK</TableHead>
          <TableHead className="text-right">Rata</TableHead>
          <TableHead className="text-right">% capaian</TableHead>
          <TableHead className="text-right">Bobot efektif</TableHead>
          <TableHead className="text-right">Gap</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.code}>
            <TableCell>
              <span className="font-mono">{row.code}</span> {row.title}
            </TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.rata_skor, 2)}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.pct_capai)}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.effective_weight, 4)}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.gap_score, 4)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function AssessmentTable({ rows }: { rows: Contributor[] }) {
  const items = rows.flatMap((row) =>
    row.assessments.map((item) => ({ ...item, sub: row.code }))
  )
  if (items.length === 0) return null
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sub-CPMK</TableHead>
          <TableHead>Asesmen</TableHead>
          <TableHead className="text-right">Bobot</TableHead>
          <TableHead className="text-right">Rata</TableHead>
          <TableHead className="text-right">% di bawah</TableHead>
          <TableHead>Tindak</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={`${item.sub}-${item.no}`}>
            <TableCell className="font-mono">{item.sub}</TableCell>
            <TableCell>{item.nama ?? "—"}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(item.bobot, 1)}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(item.rata, 2)}</TableCell>
            <TableCell className="text-right font-mono">{formatMetric(item.pct_below)}</TableCell>
            <TableCell>{item.flag ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
