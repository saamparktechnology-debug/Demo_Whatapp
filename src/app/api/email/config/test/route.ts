import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { decrypt } from '@/lib/whatsapp/encryption';
import {
  isValidEmailProvider,
  testEmailConfig,
  type EmailProviderId,
} from '@/lib/email/providers';

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin');
    const body = await request.json().catch(() => ({}));

    const provider: EmailProviderId = isValidEmailProvider(body.provider)
      ? body.provider
      : 'gmail';
    let secret = typeof body.secret === 'string' ? body.secret.trim() : '';
    let fromEmail = typeof body.fromEmail === 'string' ? body.fromEmail.trim() : '';
    let fromName =
      typeof body.fromName === 'string' ? body.fromName.trim() : undefined;
    let smtpHost =
      typeof body.smtpHost === 'string' ? body.smtpHost.trim() : undefined;
    let smtpPort = body.smtpPort ? Number(body.smtpPort) : undefined;
    let smtpSecure =
      typeof body.smtpSecure === 'boolean' ? body.smtpSecure : undefined;
    let smtpUser =
      typeof body.smtpUser === 'string' ? body.smtpUser.trim() : undefined;

    if (!secret) {
      const { data: existing, error } = await supabase
        .from('email_config')
        .select('*')
        .eq('account_id', accountId)
        .maybeSingle();
      if (error) throw error;
      if (!existing?.encrypted_secret) {
        return NextResponse.json(
          { ok: false, error: 'Enter an App Password / API Key first' },
          { status: 400 },
        );
      }
      secret = decrypt(existing.encrypted_secret);
      fromEmail = fromEmail || existing.from_email;
      fromName = fromName ?? existing.from_name ?? undefined;
      smtpHost = smtpHost ?? existing.smtp_host ?? undefined;
      smtpPort = smtpPort ?? existing.smtp_port ?? undefined;
      smtpSecure = smtpSecure ?? existing.smtp_secure ?? undefined;
      smtpUser = smtpUser ?? existing.smtp_user ?? undefined;
    }

    const result = await testEmailConfig({
      provider,
      fromName,
      fromEmail,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      secret,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
