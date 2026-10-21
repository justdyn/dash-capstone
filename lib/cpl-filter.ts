export function unmetCplCodes(cpls: { code: string; percent: number | null; met_threshold: boolean }[], selected: string): string[] {
  const codes = selectedCplCodes(cpls.map((c) => c.code), selected)
  const rowByCode = new Map(cpls.map((c) => [c.code, c]))
  return codes.filter((code) => {
    const row = rowByCode.get(code)
    return !!row && row.percent != null && row.met_threshold === false
  })
}

export function selectedCplCodes(codes: string[], selected: string): string[] {
  if (selected === "") return codes.slice()
  if (codes.includes(selected)) return [selected]
  return []
}
