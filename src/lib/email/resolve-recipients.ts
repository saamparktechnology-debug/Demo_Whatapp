import type { SupabaseClient } from '@supabase/supabase-js';
import { isValidEmail, parseEmailCsv } from './csv';

export type EmailAudienceType = 'tags' | 'all' | 'manual' | 'csv';

export interface ResolvedEmailRecipient {
  contactId: string | null;
  name: string | null;
  email: string;
}

export interface ResolveEmailRecipientsResult {
  recipients: ResolvedEmailRecipient[];
  invalidEmails: string[];
}

export async function resolveEmailRecipients(
  supabase: SupabaseClient,
  accountId: string,
  audienceType: EmailAudienceType,
  tagIds: string[],
  manualEmails: string[],
  csvText?: string,
): Promise<ResolveEmailRecipientsResult> {
  const invalidEmails: string[] = [];
  const deduped = new Map<string, ResolvedEmailRecipient>();

  const add = (email: string, name: string | null, contactId: string | null) => {
    const normalized = email.trim().toLowerCase();
    if (!isValidEmail(normalized)) {
      if (email.trim()) invalidEmails.push(email.trim());
      return;
    }
    if (!deduped.has(normalized)) {
      deduped.set(normalized, { contactId, name, email: normalized });
    }
  };

  if (audienceType === 'csv') {
    const parsed = parseEmailCsv(csvText || '');
    for (const item of parsed.valid) {
      add(item.email, item.name, null);
    }
    invalidEmails.push(...parsed.invalid);
    return { recipients: Array.from(deduped.values()), invalidEmails };
  }

  if (audienceType === 'manual') {
    for (const raw of manualEmails) {
      add(raw, null, null);
    }
    return { recipients: Array.from(deduped.values()), invalidEmails };
  }

  if (audienceType === 'all') {
    const { data, error } = await supabase
      .from('contacts')
      .select('id, name, email')
      .eq('account_id', accountId)
      .not('email', 'is', null);

    if (error) throw error;
    for (const row of data ?? []) {
      if (row.email) add(row.email, row.name, row.id);
    }
    return { recipients: Array.from(deduped.values()), invalidEmails };
  }

  // audienceType === 'tags'
  if (tagIds.length === 0) {
    return { recipients: [], invalidEmails };
  }

  const { data: tagLinks, error: tagError } = await supabase
    .from('contact_tags')
    .select('contact_id')
    .in('tag_id', tagIds);

  if (tagError) throw tagError;
  const contactIds = Array.from(
    new Set((tagLinks ?? []).map((r) => r.contact_id).filter(Boolean)),
  );

  if (contactIds.length === 0) {
    return { recipients: [], invalidEmails };
  }

  const { data: contacts, error: contactsError } = await supabase
    .from('contacts')
    .select('id, name, email')
    .eq('account_id', accountId)
    .in('id', contactIds)
    .not('email', 'is', null);

  if (contactsError) throw contactsError;
  for (const row of contacts ?? []) {
    if (row.email) add(row.email, row.name, row.id);
  }

  return { recipients: Array.from(deduped.values()), invalidEmails };
}
