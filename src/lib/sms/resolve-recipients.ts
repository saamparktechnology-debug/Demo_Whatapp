import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeIndianPhoneForFast2SMS } from './fast2sms';

export type SmsAudienceType = 'all' | 'tags' | 'manual';

export interface ResolvedSmsRecipient {
  contactId: string | null;
  name: string | null;
  rawPhone: string;
  normalizedPhone: string | null;
  valid: boolean;
  error?: string;
}

export interface ResolveSmsRecipientsResult {
  totalContacts: number;
  validRecipients: ResolvedSmsRecipient[];
  invalidRecipients: ResolvedSmsRecipient[];
}

/**
 * Resolve CRM contacts (by tagIds or all) or manual numbers into deduplicated,
 * Fast2SMS-normalized recipient records.
 */
export async function resolveSmsRecipients(params: {
  supabase: SupabaseClient;
  accountId: string;
  audienceType: SmsAudienceType;
  tagIds?: string[];
  manualNumbers?: string[];
}): Promise<ResolveSmsRecipientsResult> {
  const { supabase, accountId, audienceType, tagIds = [], manualNumbers = [] } = params;

  const rawRows: { id: string | null; name: string | null; phone: string }[] = [];

  if (audienceType === 'manual') {
    for (const num of manualNumbers) {
      const trimmed = num.trim();
      if (trimmed) {
        rawRows.push({ id: null, name: null, phone: trimmed });
      }
    }
  } else if (audienceType === 'tags') {
    if (tagIds.length === 0) {
      return { totalContacts: 0, validRecipients: [], invalidRecipients: [] };
    }

    // Fetch matching contact_ids from contact_tags (OR across selected tags)
    const { data: tagLinks, error: tagErr } = await supabase
      .from('contact_tags')
      .select('contact_id')
      .in('tag_id', tagIds);

    if (tagErr) throw tagErr;

    const contactIds = Array.from(
      new Set((tagLinks ?? []).map((r: { contact_id: string }) => r.contact_id)),
    );

    if (contactIds.length === 0) {
      return { totalContacts: 0, validRecipients: [], invalidRecipients: [] };
    }

    // Chunk .in('id', ...) to avoid PostgREST URL length / 1000-item limits
    const CHUNK = 200;
    for (let i = 0; i < contactIds.length; i += CHUNK) {
      const slice = contactIds.slice(i, i + CHUNK);
      const { data: contacts, error: cErr } = await supabase
        .from('contacts')
        .select('id, name, phone')
        .eq('account_id', accountId)
        .in('id', slice);

      if (cErr) throw cErr;
      for (const c of contacts ?? []) {
        rawRows.push({
          id: c.id,
          name: c.name ?? null,
          phone: c.phone ?? '',
        });
      }
    }
  } else {
    // 'all' contacts in account
    const { data: contacts, error: cErr } = await supabase
      .from('contacts')
      .select('id, name, phone')
      .eq('account_id', accountId);

    if (cErr) throw cErr;
    for (const c of contacts ?? []) {
      rawRows.push({
        id: c.id,
        name: c.name ?? null,
        phone: c.phone ?? '',
      });
    }
  }

  const seenNormalized = new Set<string>();
  const validRecipients: ResolvedSmsRecipient[] = [];
  const invalidRecipients: ResolvedSmsRecipient[] = [];

  for (const row of rawRows) {
    const norm = normalizeIndianPhoneForFast2SMS(row.phone);
    if (!norm.valid) {
      invalidRecipients.push({
        contactId: row.id,
        name: row.name,
        rawPhone: row.phone,
        normalizedPhone: null,
        valid: false,
        error: norm.reason,
      });
      continue;
    }

    if (seenNormalized.has(norm.number)) {
      continue;
    }
    seenNormalized.add(norm.number);

    validRecipients.push({
      contactId: row.id,
      name: row.name,
      rawPhone: row.phone,
      normalizedPhone: norm.number,
      valid: true,
    });
  }

  return {
    totalContacts: validRecipients.length + invalidRecipients.length,
    validRecipients,
    invalidRecipients,
  };
}
