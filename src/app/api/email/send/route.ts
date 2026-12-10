import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { decrypt } from '@/lib/whatsapp/encryption';
import {
  isValidEmailProvider,
  sendBulkEmail,
  type EmailProviderId,
} from '@/lib/email/providers';
import {
  resolveEmailRecipients,
  type EmailAudienceType,
} from '@/lib/email/resolve-recipients';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMITS,
} from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const { supabase, accountId, userId } = await requireRole('agent');

    const limit = checkRateLimit(`email:${userId}`, RATE_LIMITS.broadcast);
    if (!limit.success) {
      return rateLimitResponse(limit);
    }

    const body = await request.json();
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const emailBody = typeof body.body === 'string' ? body.body.trim() : '';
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
    const campaignName =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim()
        : `Email - ${new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}`;

    if (!subject) {
      return NextResponse.json(
        { error: 'Email subject is required' },
        { status: 400 },
      );
    }
    if (!emailBody) {
      return NextResponse.json(
        { error: 'Email message body is required' },
        { status: 400 },
      );
    }

    const { data: config, error: configError } = await supabase
      .from('email_config')
      .select('*')
      .eq('account_id', accountId)
      .maybeSingle();

    if (configError) throw configError;
    if (!config?.encrypted_secret || !config?.from_email) {
      return NextResponse.json(
        {
          error:
            'Email provider is not connected. Configure Gmail App Password or SMTP/API first.',
        },
        { status: 400 },
      );
    }

    const resolved = await resolveEmailRecipients(
      supabase,
      accountId,
      audienceType,
      tagIds,
      manualEmails,
      csvText,
    );

    if (resolved.recipients.length === 0) {
      return NextResponse.json(
        { error: 'No valid recipient email addresses found.' },
        { status: 400 },
      );
    }

    const provider: EmailProviderId = isValidEmailProvider(config.provider)
      ? config.provider
      : 'gmail';

    const { data: campaign, error: insertCampaignError } = await supabase
      .from('email_campaigns')
      .insert({
        account_id: accountId,
        created_by: userId,
        name: campaignName,
        subject,
        body: emailBody,
        provider,
        audience_type: audienceType,
        tag_ids: tagIds,
        total_recipients: resolved.recipients.length,
        status: 'sending',
      })
      .select('*')
      .single();

    if (insertCampaignError) throw insertCampaignError;

    const secret = decrypt(config.encrypted_secret);
    const { results } = await sendBulkEmail(
      {
        provider,
        fromName: config.from_name,
        fromEmail: config.from_email,
        smtpHost: config.smtp_host,
        smtpPort: config.smtp_port,
        smtpSecure: config.smtp_secure,
        smtpUser: config.smtp_user,
        secret,
      },
      {
        recipients: resolved.recipients.map((r) => ({
          email: r.email,
          name: r.name,
        })),
        subject,
        body: emailBody,
      },
    );

    const recipientRows = resolved.recipients.map((r, idx) => {
      const res = results[idx];
      return {
        campaign_id: campaign.id,
        contact_id: r.contactId,
        name: r.name,
        email: r.email,
        status: res?.success ? 'sent' : 'failed',
        provider_message_id: res?.messageId ?? null,
        error_message: res?.error ?? null,
        sent_at: res?.success ? new Date().toISOString() : null,
      };
    });

    await supabase.from('email_recipients').insert(recipientRows);

    const sentCount = results.filter((r) => r.success).length;
    const failedCount = results.length - sentCount;
    const finalStatus =
      failedCount === 0
        ? 'completed'
        : sentCount === 0
          ? 'failed'
          : 'partial';

    const { data: updatedCampaign } = await supabase
      .from('email_campaigns')
      .update({
        sent_count: sentCount,
        failed_count: failedCount,
        status: finalStatus,
        error_message:
          failedCount > 0
            ? results.find((r) => !r.success)?.error ?? null
            : null,
        completed_at: new Date().toISOString(),
      })
      .eq('id', campaign.id)
      .select('*')
      .single();

    return NextResponse.json({
      campaign: updatedCampaign ?? campaign,
      sentCount,
      failedCount,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
