import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  resolveSmsRecipients,
  type SmsAudienceType,
} from '@/lib/sms/resolve-recipients';

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('viewer');
    const body = await request.json().catch(() => ({}));

    const audienceType: SmsAudienceType =
      body.audienceType === 'all' || body.audienceType === 'manual'
        ? body.audienceType
        : 'tags';
    const tagIds = Array.isArray(body.tagIds)
      ? body.tagIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const manualNumbers = Array.isArray(body.manualNumbers)
      ? body.manualNumbers.filter((n: unknown): n is string => typeof n === 'string')
      : [];

    const resolved = await resolveSmsRecipients({
      supabase,
      accountId,
      audienceType,
      tagIds,
      manualNumbers,
    });

    return NextResponse.json({
      totalContacts: resolved.totalContacts,
      validCount: resolved.validRecipients.length,
      invalidCount: resolved.invalidRecipients.length,
      sampleValid: resolved.validRecipients.slice(0, 5).map((r) => ({
        name: r.name,
        phone: r.normalizedPhone,
      })),
      sampleInvalid: resolved.invalidRecipients.slice(0, 5).map((r) => ({
        name: r.name,
        phone: r.rawPhone,
        reason: r.error,
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
