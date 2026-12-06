export interface ExportableContact {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  tags?: Array<{ name: string }>;
  created_at?: string | null;
}

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Serialize contacts to CSV.
 * Returns an empty string when there are no contacts.
 */
export function exportContactsToCsv(contacts: ExportableContact[]): string {
  if (contacts.length === 0) return '';

  const header = ['name', 'phone', 'email', 'tags', 'notes', 'created_at'];
  const rows = contacts.map((c) => {
    const tagNames = (c.tags ?? []).map((t) => t.name).join('; ');
    return [
      escapeCsvField(c.name ?? ''),
      escapeCsvField(c.phone ?? ''),
      escapeCsvField(c.email ?? ''),
      escapeCsvField(tagNames),
      escapeCsvField(c.notes ?? ''),
      escapeCsvField(c.created_at ?? ''),
    ].join(',');
  });

  return [header.join(','), ...rows].join('\r\n');
}
