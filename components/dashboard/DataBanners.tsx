import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export function DataBanners({ official }: { official: boolean }) {
  if (official) return null
  return (
    <Alert>
      <AlertTitle>Ambang belum resmi</AlertTitle>
      <AlertDescription>skor_min dan proporsi_min masih estimasi.</AlertDescription>
    </Alert>
  )
}
