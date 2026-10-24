import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { StudentsClient } from "@/app/(app)/students/students-client"

export default function StudentsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
      <StudentsClient />
    </Suspense>
  )
}
