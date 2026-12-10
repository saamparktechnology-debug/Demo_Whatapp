import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  resolveEmailRecipients,
  type EmailAudienceType,
} from '@/lib/email/resolve-recipients';

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('viewer');
    const body = await request.json();

    const audienceType: EmailAudienceType =
      body.audienceType === 'all' ||
      body.audienceType === 'manual' ||
      body.audienceType === 'csv'
        ? body.audienceType
        : 'tags';

    const tagIds = Array.isArray(body.tagIds)
      ? body.tagIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const manualEmails = Array.isArray(body.manualEmails)
      ? body.manualEmails.filter((e: unknown): e is string => typeof e === 'string')
      : [];
    const csvText = typeof body.csvText === 'string' ? body.csvText : '';

    const resolved = await resolveEmailRecipients(
      supabase,
      accountId,
      audienceType,
      tagIds,
      manualEmails,
      csvText,
    );

    return NextResponse.json({
      count: resolved.recipients.length,
      invalidCount: resolved.invalidEmails.length,
      invalidEmails: resolved.invalidEmails.slice(0, 20),
      sample: resolved.recipients.slice(0, 15),
      recipients: resolved.recipients,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
