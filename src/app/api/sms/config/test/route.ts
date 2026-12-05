import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { decrypt } from '@/lib/whatsapp/encryption';
import { checkFast2SMSBalance } from '@/lib/sms/fast2sms';

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin');
    const body = await request.json().catch(() => ({}));
    let apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';

    if (!apiKey) {
      const { data: config, error } = await supabase
        .from('sms_config')
        .select('api_key')
        .eq('account_id', accountId)
        .maybeSingle();

      if (error) throw error;
      if (!config?.api_key) {
        return NextResponse.json(
          { ok: false, error: 'Fast2SMS is not configured yet' },
          { status: 400 },
        );
      }
      apiKey = decrypt(config.api_key);
    }

    const result = await checkFast2SMSBalance(apiKey);
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
