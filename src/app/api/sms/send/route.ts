import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { decrypt } from '@/lib/whatsapp/encryption';
import { sendFast2SMS } from '@/lib/sms/fast2sms';
import {
  resolveSmsRecipients,
  type SmsAudienceType,
} from '@/lib/sms/resolve-recipients';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMITS,
} from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const { supabase, accountId, userId } = await requireRole('agent');

    const limit = checkRateLimit(`sms:${userId}`, RATE_LIMITS.broadcast);
    if (!limit.success) {
      return rateLimitResponse(limit);
    }

    const body = await request.json();
    const message = typeof body.message === 'string' ? body.message.trim() : '';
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
    const campaignName =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim()
        : `SMS - ${new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}`;

    if (!message) {
      return NextResponse.json(
        { error: 'Custom SMS message is required' },
        { status: 400 },
      );
    }

    if (audienceType === 'tags' && tagIds.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one contact tag' },
        { status: 400 },
      );
    }

    const { data: config, error: configError } = await supabase
      .from('sms_config')
      .select('api_key, default_route, sender_id')
      .eq('account_id', accountId)
      .maybeSingle();

    if (configError) throw configError;
    if (!config?.api_key) {
      return NextResponse.json(
        {
          error:
            'Fast2SMS is not connected. Please add your Fast2SMS API key first.',
        },
        { status: 400 },
      );
    }

    const apiKey = decrypt(config.api_key);

    const resolved = await resolveSmsRecipients({
      supabase,
      accountId,
      audienceType,
      tagIds,
      manualNumbers,
    });

    if (resolved.validRecipients.length === 0) {
      return NextResponse.json(
        {
          error:
            resolved.invalidRecipients.length > 0
              ? 'None of the selected contacts have a valid 10-digit Indian mobile number.'
              : 'No contacts found for the selected audience.',
        },
        { status: 400 },
      );
    }

    const totalRecipients =
      resolved.validRecipients.length + resolved.invalidRecipients.length;

    const { data: campaign, error: campErr } = await supabase
      .from('sms_campaigns')
      .insert({
        account_id: accountId,
        created_by: userId,
        name: campaignName,
        message,
        route: config.default_route || 'q',
        audience_type: audienceType,
        tag_ids: audienceType === 'tags' ? tagIds : [],
        total_recipients: totalRecipients,
        status: 'sending',
      })
      .select('*')
      .single();

    if (campErr || !campaign) {
      throw campErr ?? new Error('Failed to create SMS campaign');
    }

    const validNumbers = resolved.validRecipients.map(
      (r) => r.normalizedPhone as string,
    );

    const sendResult = await sendFast2SMS({
      apiKey,
      message,
      numbers: validNumbers,
      route: config.default_route || 'q',
      senderId: config.sender_id,
    });

    // Build per-number batch outcome map
    const numberOutcome = new Map<
      string,
      { success: boolean; error?: string }
    >();
    for (const batch of sendResult.batches) {
      for (const num of batch.numbers) {
        numberOutcome.set(num, { success: batch.success, error: batch.error });
      }
    }

    const nowIso = new Date().toISOString();
    const recipientRows = [
      ...resolved.validRecipients.map((r) => {
        const outcome = numberOutcome.get(r.normalizedPhone as string);
        const sent = outcome?.success ?? false;
        return {
          campaign_id: campaign.id,
          contact_id: r.contactId,
          contact_name: r.name,
          phone: r.normalizedPhone as string,
          status: sent ? 'sent' : 'failed',
          error_message: sent ? null : outcome?.error ?? 'Send failed',
          sent_at: sent ? nowIso : null,
        };
      }),
      ...resolved.invalidRecipients.map((r) => ({
        campaign_id: campaign.id,
        contact_id: r.contactId,
        contact_name: r.name,
        phone: r.rawPhone || 'N/A',
        status: 'failed',
        error_message: r.error ?? 'Invalid phone number',
        sent_at: null,
      })),
    ];

    if (recipientRows.length > 0) {
      const { error: recErr } = await supabase
        .from('sms_recipients')
        .insert(recipientRows);
      if (recErr) {
        console.error('[sms/send] Failed to insert sms_recipients:', recErr);
      }
    }

    const sentCount = recipientRows.filter((r) => r.status === 'sent').length;
    const failedCount = recipientRows.filter((r) => r.status === 'failed').length;
    const finalStatus =
      sentCount === 0
        ? 'failed'
        : failedCount > 0
          ? 'partial'
          : 'completed';

    const { data: updatedCampaign, error: updErr } = await supabase
      .from('sms_campaigns')
      .update({
        sent_count: sentCount,
        failed_count: failedCount,
        status: finalStatus,
        fast2sms_request_id: sendResult.requestIds[0] ?? null,
        error_message: sendResult.errorMessage ?? null,
        completed_at: nowIso,
      })
      .eq('id', campaign.id)
      .select('*')
      .single();

    if (updErr) {
      console.error('[sms/send] Failed to update campaign status:', updErr);
    }

    if (sentCount === 0) {
      return NextResponse.json(
        {
          error: sendResult.errorMessage || 'Fast2SMS failed to send SMS',
          campaign: updatedCampaign ?? campaign,
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      campaign: updatedCampaign ?? campaign,
      sent: sentCount,
      failed: failedCount,
      requestIds: sendResult.requestIds,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
