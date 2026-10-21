export function pageWindow(currentPage: number, pageCount: number): number[] {
  if (pageCount <= 3) return Array.from({ length: pageCount }, (_, index) => index + 1)
  if (currentPage <= 2) return [1, 2, 3]
  if (currentPage >= pageCount - 1) return [pageCount - 2, pageCount - 1, pageCount]
  return [currentPage - 1, currentPage, currentPage + 1]
}
