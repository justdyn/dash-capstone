import { redirect } from "next/navigation"

export default async function CplRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => [v ?? []].flat().map((x) => [k, x])))
  query.set("cpl", decodeURIComponent((await params).code))
  redirect(`/?${query}`)
}
