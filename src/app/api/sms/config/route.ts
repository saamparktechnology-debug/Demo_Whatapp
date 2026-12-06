import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { decrypt, encrypt } from '@/lib/whatsapp/encryption';
import { maskApiKey } from '@/lib/sms/fast2sms';

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    (err.message?.includes('sms_config') && err.message?.includes('does not exist')) ||
    false
  );
}

export async function GET() {
  try {
    const { supabase, accountId } = await requireRole('viewer');

    const { data, error } = await supabase
      .from('sms_config')
      .select('provider, api_key, default_route, sender_id, updated_at')
      .eq('account_id', accountId)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          {
            configured: false,
            migrationRequired: true,
            error: 'SMS database tables are not created yet. Run migration 040_sms_fast2sms.sql in Supabase.',
          },
          { status: 200 },
        );
      }
      throw error;
    }

    if (!data) {
      return NextResponse.json({
        configured: false,
        provider: 'fast2sms',
        maskedApiKey: null,
        defaultRoute: 'q',
        senderId: null,
        updatedAt: null,
      });
    }

    let masked: string | null = '••••••••';
    try {
      masked = maskApiKey(decrypt(data.api_key));
    } catch {
      masked = '••••••••';
    }

    return NextResponse.json({
      configured: true,
      provider: data.provider,
      maskedApiKey: masked,
      defaultRoute: data.default_route,
      senderId: data.sender_id,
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

    const rawApiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const defaultRoute =
      typeof body.defaultRoute === 'string' && body.defaultRoute.trim()
        ? body.defaultRoute.trim()
        : 'q';
    const senderId =
      typeof body.senderId === 'string' && body.senderId.trim()
        ? body.senderId.trim()
        : null;

    if (!rawApiKey) {
      return NextResponse.json(
        { error: 'Fast2SMS API key is required' },
        { status: 400 },
      );
    }

    const encryptedKey = encrypt(rawApiKey);

    const { data, error } = await supabase
      .from('sms_config')
      .upsert(
        {
          account_id: accountId,
          provider: 'fast2sms',
          api_key: encryptedKey,
          default_route: defaultRoute,
          sender_id: senderId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'account_id' },
      )
      .select('provider, default_route, sender_id, updated_at')
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          {
            error:
              'SMS database tables are not created yet. Run migration 040_sms_fast2sms.sql in Supabase.',
          },
          { status: 500 },
        );
      }
      throw error;
    }

    return NextResponse.json({
      configured: true,
      provider: data.provider,
      maskedApiKey: maskApiKey(rawApiKey),
      defaultRoute: data.default_route,
      senderId: data.sender_id,
      updatedAt: data.updated_at,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE() {
  try {
    const { supabase, accountId } = await requireRole('admin');
    const { error } = await supabase
      .from('sms_config')
      .delete()
      .eq('account_id', accountId);

    if (error) throw error;
    return NextResponse.json({ configured: false });
  } catch (err) {
    return toErrorResponse(err);
  }
}
