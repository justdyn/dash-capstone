import { cleanup, render } from "@testing-library/react"
import { afterEach, expect, test } from "vitest"

import { AchievementBarChart } from "@/components/dashboard/AchievementBarChart"
import { ScoreHistogram } from "@/components/dashboard/ScoreHistogram"
import { TrendChart } from "@/components/dashboard/TrendChart"
import { ScoreCharts } from "@/components/class-dashboard/score-charts"
import { CourseAchievement } from "@/components/dashboard/program-charts"

afterEach(cleanup)

test.each([
  ["Capaian CPL", <AchievementBarChart key="achievement" units={[{ level: "cpl", code: "CPL-01", title: "Analisis", n: 12, rata_skor: 60, pct_capai: 50, status: "BELUM" }]} line={75} />, ["Capaian CPL", "CPL", "% capaian", "Di bawah ambang"]],
  ["Tren", <TrendChart key="trend" title="Tren" line={75} points={[{ semester: "Ganjil 2025/2026", semester_key: 1, class_section: "A", level: "cpl", code: "CPL-01", n: 12, rata_skor: 60, pct_capai: 50, status: "BELUM" }]} />, ["Tren", "Semester", "% capaian", "Rata skor", "Di bawah ambang"]],
  ["Sebaran skor", <ScoreHistogram key="histogram" data={{ n: 12, bins: [{ lo: 0, hi: 50, count: 4 }, { lo: 51, hi: 100, count: 8 }] }} />, ["Sebaran skor", "Rentang skor", "Jumlah mahasiswa", "Jumlah"]],
  ["Rata-rata per komponen", <ScoreCharts key="score" sheet={{ meta: {}, components: [{ id: "1", week: "1", label: "Ujian", weight: 100, class_mean: 62 }], kpis: {}, students: [] } as never} student={{ nim: "24000001", name: "Mahasiswa A", components: [58], total: 58 } as never} showStudentsLink={false} />, ["Rata-rata per komponen", "Skor 0–100", "Rata-rata kelas", "Mahasiswa terpilih", "Garis putus-putus"]],
  ["Grafik ketercapaian per mata kuliah", <CourseAchievement key="program" cpls={[{ code: "CPL-08", title: "Analisis", n: 20, rata_skor: 58, pct_capai: 58, status: "BELUM", weighting: "sks", contributors: [{ course_code: "SI2514024", course_name: "Analisis Data", sks: 3, semester_ke: 4, mapping_status: "RESMI", n: 20, pct_capai: 58, status: "BELUM" }] }] as never} threshold={75} />, ["Grafik ketercapaian per mata kuliah", "SI2514024", "CPL-08", "%", "Di bawah ambang"]],
])("%s chart presents title, labeled units, series legend and a non-color status cue", (_name, chart, requiredContent) => {
  render(chart)
  const rendered = document.body.textContent ?? ""
  const missing = (requiredContent as string[]).filter((content) => !rendered.includes(content))
  expect(missing, `Missing chart contract content: ${missing.join(", ")}`).toEqual([])
})
