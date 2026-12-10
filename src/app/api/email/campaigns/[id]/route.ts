import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, accountId } = await requireRole('viewer');
    const { id } = await context.params;

    const { data: campaign, error } = await supabase
      .from('email_campaigns')
      .select('*')
      .eq('account_id', accountId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    const { data: recipients, error: recError } = await supabase
      .from('email_recipients')
      .select('*')
      .eq('campaign_id', id)
      .order('created_at', { ascending: true });

    if (recError) throw recError;

    return NextResponse.json({
      campaign,
      recipients: recipients ?? [],
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
