// Layout adapted from next-shadcn-admin-dashboard (MIT), Academy dashboard.
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function SectionCard({
  title, description, action, children, className,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle><h2 className="text-sm">{title}</h2></CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild variant="ghost" size="sm" className="-my-1 text-muted-foreground">
      <Link href={href} scroll={href.startsWith("#") ? undefined : false}>{children}<ArrowRight data-icon="inline-end" /></Link>
    </Button>
  )
}

export function DotPattern({ id, color }: { id: string; color: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill={color} opacity=".24" />
      <circle cx="1" cy="1" r="1" fill={color} />
    </pattern>
  )
}

export function SemesterTile({ semester }: { semester: string }) {
  const match = /^(Ganjil|Genap)\s+(\d{4})\/(\d{4})$/.exec(semester.trim())
  return (
    <span title={semester} className="flex min-h-12 min-w-12 shrink-0 flex-col items-center justify-center rounded-lg border bg-muted/40 px-1">
      <span className="sr-only">{semester}</span>
      <span aria-hidden="true" className="text-xs text-muted-foreground">{match?.[1] === "Ganjil" ? "GJL" : match ? "GNP" : "—"}</span>
      <span aria-hidden="true" className="font-medium tabular-nums">{match ? (match[1] === "Ganjil" ? match[2] : match[3]).slice(-2) : "—"}</span>
    </span>
  )
}
