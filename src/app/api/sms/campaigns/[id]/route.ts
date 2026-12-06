import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, accountId } = await requireRole('viewer');
    const { id } = await context.params;

    const { data: campaign, error: campErr } = await supabase
      .from('sms_campaigns')
      .select('*')
      .eq('id', id)
      .eq('account_id', accountId)
      .maybeSingle();

    if (campErr) throw campErr;
    if (!campaign) {
      return NextResponse.json({ error: 'SMS campaign not found' }, { status: 404 });
    }

    const { data: recipients, error: recErr } = await supabase
      .from('sms_recipients')
      .select('*')
      .eq('campaign_id', id)
      .order('status', { ascending: true });

    if (recErr) throw recErr;

    return NextResponse.json({
      campaign,
      recipients: recipients ?? [],
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
