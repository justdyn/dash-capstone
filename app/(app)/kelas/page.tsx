import { redirect } from "next/navigation"
import { classRedirectQuery } from "@/lib/dashboard-format"

export default async function KelasRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => [v ?? []].flat().map((x) => [k, x])))
  redirect(`/?${classRedirectQuery(query)}`)
}
