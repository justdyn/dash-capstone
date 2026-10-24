import raw from "./dummy.json"

export const classDashboard = raw

export type ClassStudent = (typeof raw.students)[number]
