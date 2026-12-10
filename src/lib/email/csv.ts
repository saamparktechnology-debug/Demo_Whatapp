export interface CsvEmailRecipient {
  email: string;
  name: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return EMAIL_RE.test(raw.trim());
}

/**
 * Parse a CSV (or newline-separated list) containing `email` (and optional `name`)
 * into deduplicated email recipients.
 */
export function parseEmailCsv(text: string): {
  valid: CsvEmailRecipient[];
  invalid: string[];
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return { valid: [], invalid: [] };

  // Detect optional header row
  const firstCols = lines[0].split(',').map((c) => c.trim().replace(/^"|"$/g, '').toLowerCase());
  const emailColIdx = firstCols.findIndex((c) => c === 'email' || c === 'e-mail' || c === 'mail');
  const nameColIdx = firstCols.findIndex((c) => c === 'name' || c === 'full_name');
  const hasHeader = emailColIdx !== -1;

  const startIdx = hasHeader ? 1 : 0;
  const eIdx = hasHeader ? emailColIdx : 0;
  const nIdx = hasHeader ? nameColIdx : 1;

  const seen = new Set<string>();
  const valid: CsvEmailRecipient[] = [];
  const invalid: string[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const rawEmail = (cols[eIdx] ?? '').trim().toLowerCase();
    const rawName = nIdx >= 0 ? (cols[nIdx] ?? '').trim() || null : null;
    if (!rawEmail) continue;

    if (!isValidEmail(rawEmail)) {
      invalid.push(rawEmail);
      continue;
    }
    if (seen.has(rawEmail)) continue;
    seen.add(rawEmail);
    valid.push({ email: rawEmail, name: rawName });
  }

  return { valid, invalid };
}

function escapeCsv(val: string): string {
  if (/[",\r\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export interface ExportableEmailRow {
  email: string;
  name?: string | null;
  status?: string | null;
  error_message?: string | null;
  sent_at?: string | null;
}

/**
 * Serialize email recipients / campaign logs to CSV.
 * Returns empty string when there are no rows.
 */
export function exportEmailsToCsv(rows: ExportableEmailRow[]): string {
  if (rows.length === 0) return '';
  const hasStatus = rows.some((r) => Boolean(r.status));
  const header = hasStatus
    ? ['email', 'name', 'status', 'error_message', 'sent_at']
    : ['email', 'name'];

  const lines = rows.map((r) => {
    const base = [escapeCsv(r.email), escapeCsv(r.name ?? '')];
    if (hasStatus) {
      base.push(
        escapeCsv(r.status ?? ''),
        escapeCsv(r.error_message ?? ''),
        escapeCsv(r.sent_at ?? ''),
      );
    }
    return base.join(',');
  });

  return [header.join(','), ...lines].join('\r\n');
}
