import assert from "node:assert/strict"
import { test } from "node:test"
import { searchProgramCpls, matchesFollowupStatus, matchesClassStudent } from "./dashboard-search.ts"

test("program search retains all courses for a CPL match and limits contributions for a course match", () => {
  const cpls = [{ code: "CPL-01", title: "Analisis", contributors: [
    { course_code: "SI01", course_name: "Basis Data" }, { course_code: "SI02", course_name: "Jaringan" },
  ] }]
  assert.equal(searchProgramCpls(cpls, "analisis")[0].contributors.length, 2)
  assert.deepEqual(searchProgramCpls(cpls, "basis  data")[0].contributors.map((course) => course.course_code), ["SI01"])
  assert.deepEqual(searchProgramCpls(cpls, "z"), [])
})

test("legacy OPEN and combined follow-up statuses retain their meanings", () => {
  const overdue = { status: "OPEN", semester_target_key: 20241, latest_semester_key: 20242 }
  const onTrack = { ...overdue, semester_target_key: 20242 }
  assert.equal(matchesFollowupStatus(overdue, ["OPEN"]), true)
  assert.equal(matchesFollowupStatus(overdue, ["ON_TRACK", "SELESAI"]), false)
  assert.equal(matchesFollowupStatus(onTrack, ["ON_TRACK", "SELESAI"]), true)
  assert.equal(matchesFollowupStatus({ ...onTrack, status: "SELESAI" }, ["ON_TRACK", "SELESAI"]), true)
})

test("class search combines the name or NIM with the attention filter", () => {
  const student = { nim: "2424", name: "Siti Aminah", components: [72, null, 25] }
  assert.equal(matchesClassStudent(student, "2", true), true)
  assert.equal(matchesClassStudent(student, " Siti  Aminah ", false), true)
  assert.equal(matchesClassStudent({ ...student, components: [72, null] }, "Siti", true), false)
})
