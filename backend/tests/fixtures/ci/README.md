# CI data

- `golden-import.xlsx` uses four fictional students and hand-written scores across the 19 seeded assessment IDs. It replaces copies of older workbooks with unverified identities or grades.
- `class-sheet.xlsx` preserves the generated score distribution used by the class-sheet test. It contains fresh identifiers and generic names.
- The eight offering workbooks preserve the generated score matrix and test weights described in the dashboard spec. Their synthetic identifiers also appear in the long CSV so the independent attainment and cohort assertions keep working.
- The CSVs contain only columns read by the tests. The workbooks contain only required sheets and values, with no source document metadata.
