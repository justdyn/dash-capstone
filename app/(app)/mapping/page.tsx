"use client"

import Link from "next/link"
import { useState } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { mappingRequest, type MappingPreview } from "@/lib/api"

export default function MappingPage() {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<MappingPreview | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [applied, setApplied] = useState<MappingPreview | null>(null)
  async function request(path: string) {
    if (!file && path !== "/template") return
    setBusy(true); setError("")
    try {
      const result = await mappingRequest(path, path === "/template" ? undefined : file ?? undefined)
      if (path === "/preview") setPreview(result)
      if (path === "") setApplied(result)
    } catch (err) { setError(err instanceof Error ? err.message : "Permintaan gagal") } finally { setBusy(false) }
  }
  return <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
    <div><h1 className="text-2xl font-semibold tracking-tight">Impor pemetaan</h1><p className="text-sm text-muted-foreground">Unggah pemetaan resmi prodi (dari RPS). Sistem tidak menyusun kurikulum.</p></div>
    {applied && <Alert><AlertTitle>Pemetaan {applied.course_count ?? 1} mata kuliah diterapkan.</AlertTitle><AlertDescription>{applied.cpl_new} CPL baru, {applied.cpl_updated} CPL diperbarui. <Link className="underline" href="/">Lihat dasbor</Link></AlertDescription></Alert>}
    <Card><CardHeader><CardTitle>Impor pemetaan CPL–CPMK</CardTitle><CardDescription>Gunakan berkas Excel template atau JSON seed yang sudah tersedia.</CardDescription></CardHeader>
      <CardContent className="flex flex-col items-start gap-4"><Button variant="outline" onClick={() => void request("/template")} disabled={busy}>Unduh template</Button>
        <Input aria-label="Berkas pemetaan" type="file" accept=".xlsx,.json" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setPreview(null); setApplied(null) }} />
        <Button onClick={() => void request("/preview")} disabled={!file || busy}>Pratinjau</Button>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {preview && <div className="w-full space-y-4"><p className="text-sm">{preview.courses?.length ? `${preview.courses.length} mata kuliah · ` : `${preview.course_code} · `}{preview.counts.cpl} CPL · {preview.counts.cpmk} CPMK · {preview.counts.sub_cpmk} sub-CPMK · {preview.counts.components} komponen ({preview.counts.cpl_new} CPL baru, {preview.counts.cpl_updated} diperbarui).</p>
          {preview.errors.length > 0 && <Alert variant="destructive"><AlertTitle>Perbaiki kesalahan sebelum menerapkan</AlertTitle><AlertDescription><ul className="list-disc pl-5">{preview.errors.map((item) => <li key={item}>{item}</li>)}</ul></AlertDescription></Alert>}
          {preview.warnings.length > 0 && <Alert><AlertTitle>Peringatan</AlertTitle><AlertDescription><ul className="list-disc pl-5">{preview.warnings.map((item) => <li key={item}>{item}</li>)}</ul></AlertDescription></Alert>}
          {preview.cpls.length > 0 && <section className="space-y-2"><h2 className="text-base font-semibold">CPL dari berkas</h2><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Kode</TableHead><TableHead>CPL</TableHead><TableHead>Ambang</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{preview.cpls.map((cpl) => <TableRow key={cpl.code}><TableCell>{cpl.code}</TableCell><TableCell>{cpl.title}</TableCell><TableCell>{cpl.ambang ?? "Bawaan"}</TableCell><TableCell><Badge variant="outline">{cpl.status}</Badge></TableCell></TableRow>)}</TableBody></Table></div></section>}
          {preview.courses?.map((course) => <details key={course.course_code} className="rounded-md border p-4" open><summary className="cursor-pointer font-medium">{course.course_code} {course.course_name}<span className="ml-3 inline-flex flex-wrap gap-1.5 align-middle"><Badge variant="secondary">{course.counts.cpmk} CPMK</Badge><Badge variant="secondary">{course.counts.sub_cpmk} sub-CPMK</Badge><Badge variant="secondary">{course.counts.components} komponen</Badge></span></summary><div className="mt-3 space-y-3">{course.errors.length > 0 && <Alert variant="destructive"><AlertDescription><ul className="list-disc pl-5">{course.errors.map((item) => <li key={item}>{item}</li>)}</ul></AlertDescription></Alert>}{course.warnings.length > 0 && <Alert><AlertTitle>Peringatan</AlertTitle><AlertDescription><ul className="list-disc pl-5">{course.warnings.map((item) => <li key={item}>{item}</li>)}</ul></AlertDescription></Alert>}</div></details>)}
          <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>ID komponen</TableHead><TableHead>Sub-CPMK</TableHead><TableHead>CPMK</TableHead><TableHead>CPL</TableHead></TableRow></TableHeader><TableBody>{preview.links.map((row) => <TableRow key={row.component_id}><TableCell>{row.component_id}</TableCell><TableCell>{row.sub_cpmk_code}</TableCell><TableCell>{row.cpmk_code}</TableCell><TableCell>{row.cpl_codes.join(", ")}</TableCell></TableRow>)}</TableBody></Table></div>
          <Button disabled={busy || preview.errors.length > 0 || (preview.courses?.some((course) => course.errors.length > 0) ?? false)} onClick={() => void request("")}>Terapkan pemetaan</Button>
          {preview.course_code && <Button variant="link" asChild><Link href="/">Lihat dasbor</Link></Button>}
        </div>}
      </CardContent></Card>
    </div>
}
