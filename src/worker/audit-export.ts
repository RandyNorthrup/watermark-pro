/**
 * Streams a workspace's audit history as CSV or JSON. Rows are read from the
 * store one batch at a time as the client consumes the body, so memory stays
 * bounded by the batch size however long the history is.
 */
import { AUDIT_POLICY, type AuditExportFormat, type AuditFilters } from '../shared/audit'
import type { AuditPosition, AuditRecord, AuditRecordPage } from './audit'
import { auditToDto } from './dto'

/**
 * Spreadsheet programs run a cell that starts with one of these as a formula
 * (OWASP "CSV injection"); tab and carriage return can hide such a prefix.
 */
const FORMULA_TRIGGERS = new Set(['=', '+', '-', '@', '\t', '\r'])
const CSV_LINE_END = '\r\n'
/** Lets Excel detect UTF-8, so names in every language survive opening the file. */
const UTF8_BOM = '\u{FEFF}'

/**
 * One RFC 4180 field: a leading formula trigger is neutralised with an
 * apostrophe, then the whole field is quoted with inner quotes doubled, so
 * commas, quotes and line breaks stay inside the cell.
 */
export function csvField(value: string): string {
  const safe = FORMULA_TRIGGERS.has(value.charAt(0)) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

function csvLine(values: readonly string[]): string {
  return `${values.map((value) => csvField(value)).join(',')}${CSV_LINE_END}`
}

function csvRecord(record: AuditRecord): string {
  const dto = auditToDto(record)
  const cells: Record<(typeof AUDIT_POLICY.csvColumns)[number], string> = {
    createdAt: dto.createdAt,
    id: dto.id,
    action: dto.action,
    actorUserId: dto.actorUserId ?? '',
    actorName: dto.actorName ?? '',
    targetType: dto.targetType,
    targetId: dto.targetId ?? '',
    metadata: dto.metadata === null ? '' : JSON.stringify(dto.metadata),
  }
  return csvLine(AUDIT_POLICY.csvColumns.map((column) => cells[column]))
}

export interface AuditExportOptions {
  format: AuditExportFormat
  organizationId: string
  exportedAt: Date
  filters: AuditFilters
  /** Reads the next batch after `after` (undefined for the first batch). */
  load: (after: AuditPosition | undefined) => Promise<AuditRecordPage>
}

/** Text written before the first row and after the last one. */
function frame(options: AuditExportOptions): { head: string; tail: string } {
  if (options.format === 'csv')
    return { head: UTF8_BOM + csvLine(AUDIT_POLICY.csvColumns), tail: '' }
  const header = JSON.stringify({
    organizationId: options.organizationId,
    exportedAt: options.exportedAt.toISOString(),
    filters: options.filters,
  })
  // Open the header object and append the entries array to it.
  return { head: `${header.slice(0, -1)},"entries":[`, tail: '\n]}\n' }
}

/**
 * The export body. A failed batch read errors the stream, which aborts the
 * download rather than ending it early: a short file never looks complete.
 */
export function auditExportStream(options: AuditExportOptions): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  const { head, tail } = frame(options)
  let after: AuditPosition | undefined
  let written = 0
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(head))
    },
    async pull(controller) {
      const page = await options.load(after)
      let chunk = ''
      for (const record of page.records) {
        if (options.format === 'csv') chunk += csvRecord(record)
        else chunk += `${written === 0 ? '\n' : ',\n'}${JSON.stringify(auditToDto(record))}`
        written += 1
      }
      if (page.next === null) {
        controller.enqueue(encoder.encode(chunk + tail))
        controller.close()
        return
      }
      if (chunk !== '') controller.enqueue(encoder.encode(chunk))
      after = page.next
    },
  })
}
