import { describe, it, expect } from 'vitest';
import { exportEmailsToCsv, isValidEmail, parseEmailCsv } from './csv';

describe('isValidEmail', () => {
  it('validates standard emails and rejects invalid ones', () => {
    expect(isValidEmail('alice@example.com')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
});

describe('parseEmailCsv', () => {
  it('parses CSV with header, deduplicates, and collects invalid rows', () => {
    const res = parseEmailCsv(
      'name,email\nAarav,aarav@example.com\nPriya,PRIYA@EXAMPLE.COM\nDup,aarav@example.com\nBad,bad-email',
    );
    expect(res.valid).toEqual([
      { email: 'aarav@example.com', name: 'Aarav' },
      { email: 'priya@example.com', name: 'Priya' },
    ]);
    expect(res.invalid).toEqual(['bad-email']);
  });
});

describe('exportEmailsToCsv', () => {
  it('returns empty string when empty', () => {
    expect(exportEmailsToCsv([])).toBe('');
  });

  it('serializes email rows with status when present', () => {
    const csv = exportEmailsToCsv([
      { email: 'a@test.com', name: 'Alice', status: 'sent', sent_at: '2026-01-01T00:00:00Z' },
    ]);
    expect(csv).toBe(
      'email,name,status,error_message,sent_at\r\na@test.com,Alice,sent,,2026-01-01T00:00:00Z',
    );
  });
});
