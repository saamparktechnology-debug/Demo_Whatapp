import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { decrypt, encrypt } from '@/lib/whatsapp/encryption';
import {
  isValidEmailProvider,
  maskEmailSecret,
  type EmailProviderId,
} from '@/lib/email/providers';
import { isValidEmail } from '@/lib/email/csv';

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    (err.message?.includes('email_config') && err.message?.includes('does not exist')) ||
    false
  );
}

export async function GET() {
  try {
    const { supabase, accountId } = await requireRole('viewer');

    const { data, error } = await supabase
      .from('email_config')
      .select(
        'provider, from_name, from_email, smtp_host, smtp_port, smtp_secure, smtp_user, encrypted_secret, updated_at',
      )
      .eq('account_id', accountId)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          {
            configured: false,
            migrationRequired: true,
            error:
              'Email database tables are not created yet. Run migration 041_email_bulk_mail.sql in Supabase.',
          },
          { status: 200 },
        );
      }
      throw error;
    }

    if (!data) {
      return NextResponse.json({
        configured: false,
        provider: 'gmail',
        fromName: null,
        fromEmail: null,
        smtpHost: null,
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: null,
        maskedSecret: null,
        updatedAt: null,
      });
    }

    let maskedSecret: string | null = '••••••••';
    try {
      maskedSecret = maskEmailSecret(decrypt(data.encrypted_secret));
    } catch {
      maskedSecret = '••••••••';
    }

    return NextResponse.json({
      configured: true,
      provider: data.provider,
      fromName: data.from_name,
      fromEmail: data.from_email,
      smtpHost: data.smtp_host,
      smtpPort: data.smtp_port,
      smtpSecure: data.smtp_secure,
      smtpUser: data.smtp_user,
      maskedSecret,
      updatedAt: data.updated_at,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin');
    const body = await request.json();

    const provider: EmailProviderId = isValidEmailProvider(body.provider)
      ? body.provider
      : 'gmail';
    const fromName =
      typeof body.fromName === 'string' && body.fromName.trim()
        ? body.fromName.trim()
        : null;
    const fromEmail = typeof body.fromEmail === 'string' ? body.fromEmail.trim() : '';
    const smtpHost =
      typeof body.smtpHost === 'string' && body.smtpHost.trim()
        ? body.smtpHost.trim()
        : null;
    const smtpPort =
      typeof body.smtpPort === 'number' && Number.isFinite(body.smtpPort)
        ? body.smtpPort
        : body.smtpPort
          ? Number(body.smtpPort) || null
          : null;
    const smtpSecure =
      typeof body.smtpSecure === 'boolean' ? body.smtpSecure : true;
    const smtpUser =
      typeof body.smtpUser === 'string' && body.smtpUser.trim()
        ? body.smtpUser.trim()
        : null;
    const secret = typeof body.secret === 'string' ? body.secret.trim() : '';

    if (!isValidEmail(fromEmail)) {
      return NextResponse.json(
        { error: 'Valid From Email address is required' },
        { status: 400 },
      );
    }

    let encryptedSecret: string;
    if (secret) {
      encryptedSecret = encrypt(secret);
    } else {
      const { data: existing, error: existingErr } = await supabase
        .from('email_config')
        .select('encrypted_secret')
        .eq('account_id', accountId)
        .maybeSingle();
      if (existingErr) throw existingErr;
      if (!existing?.encrypted_secret) {
        return NextResponse.json(
          { error: 'App Password or API Key is required' },
          { status: 400 },
        );
      }
      encryptedSecret = existing.encrypted_secret;
    }

    const { error } = await supabase.from('email_config').upsert(
      {
        account_id: accountId,
        provider,
        from_name: fromName,
        from_email: fromEmail,
        smtp_host: smtpHost,
        smtp_port: smtpPort,
        smtp_secure: smtpSecure,
        smtp_user: smtpUser,
        encrypted_secret: encryptedSecret,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'account_id' },
    );

    if (error) throw error;

    return NextResponse.json({
      configured: true,
      provider,
      fromName,
      fromEmail,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE() {
  try {
    const { supabase, accountId } = await requireRole('admin');
    const { error } = await supabase
      .from('email_config')
      .delete()
      .eq('account_id', accountId);

    if (error) throw error;
    return NextResponse.json({ configured: false });
  } catch (err) {
    return toErrorResponse(err);
  }
}
