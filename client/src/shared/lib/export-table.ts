export type ExportCell = string | number | boolean | null | undefined
export type ExportRow = Record<string, ExportCell>

function formatCell(value: ExportCell) {
  if (value == null) return ''
  return String(value)
}

function escapeCsvCell(value: ExportCell) {
  return `"${formatCell(value).replaceAll('"', '""')}"`
}

function escapeHtmlCell(value: ExportCell) {
  return formatCell(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function downloadBlob(fileName: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export function exportRowsToCsv(fileName: string, rows: ExportRow[]) {
  const headers = rows[0] ? Object.keys(rows[0]) : []
  const content = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(';')),
  ].join('\n')

  downloadBlob(fileName, `\ufeff${content}`, 'text/csv;charset=utf-8')
}

export function exportRowsToExcel(fileName: string, rows: ExportRow[]) {
  const headers = rows[0] ? Object.keys(rows[0]) : []
  const tableRows = [
    `<tr>${headers.map((header) => `<th>${escapeHtmlCell(header)}</th>`).join('')}</tr>`,
    ...rows.map((row) => `<tr>${headers.map((header) => `<td>${escapeHtmlCell(row[header])}</td>`).join('')}</tr>`),
  ].join('')

  downloadBlob(
    fileName,
    `<!doctype html><html><head><meta charset="utf-8" /></head><body><table>${tableRows}</table></body></html>`,
    'application/vnd.ms-excel;charset=utf-8',
  )
}
