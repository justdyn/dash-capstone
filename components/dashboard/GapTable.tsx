import Link from "next/link"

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
  query,
}: {
  rows: { code: string; pct: number | null; status: string; contributor: string | null }[]
  query: string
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
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.code}>
            <TableCell>
              <Link className="font-mono underline" href={`/cpl/${encodeURIComponent(row.code)}${query}`}>
                {row.code}
              </Link>
            </TableCell>
            <TableCell className="text-right font-mono">{formatMetric(row.pct)}</TableCell>
            <TableCell>
              <StatusBadge status={row.status} />
            </TableCell>
            <TableCell>{row.contributor ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
