import { describe, it, expect } from 'vitest';
import { exportContactsToCsv } from './export-contact-csv';

describe('exportContactsToCsv', () => {
  it('returns an empty string when no contacts exist', () => {
    expect(exportContactsToCsv([])).toBe('');
  });

  it('serializes contacts with headers and proper CSV escaping', () => {
    const csv = exportContactsToCsv([
      {
        name: 'Aarav, Sharma',
        phone: '+919876543210',
        email: 'aarav@example.com',
        tags: [{ name: 'VIP' }, { name: 'Lead' }],
        notes: 'Said "call back"',
        created_at: '2026-01-15T10:00:00Z',
      },
      {
        name: 'Priya',
        phone: '9123456789',
        email: null,
        tags: [],
        notes: null,
        created_at: '2026-01-16T12:00:00Z',
      },
    ]);

    expect(csv).toBe(
      [
        'name,phone,email,tags,notes,created_at',
        '"Aarav, Sharma",+919876543210,aarav@example.com,VIP; Lead,"Said ""call back""",2026-01-15T10:00:00Z',
        'Priya,9123456789,,,,2026-01-16T12:00:00Z',
      ].join('\r\n'),
    );
  });
});
