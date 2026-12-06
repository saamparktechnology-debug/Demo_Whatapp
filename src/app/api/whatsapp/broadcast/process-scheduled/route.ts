import { NextResponse } from 'next/server';
import { after } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  deliverBroadcast,
  finalizeBroadcastStatus,
} from '@/lib/whatsapp/broadcast-core';
import {
  claimBroadcastDelivery,
  markBroadcastSending,
  planBroadcastResume,
  releaseBroadcastDelivery,
} from '@/lib/whatsapp/broadcast-resume';

export const maxDuration = 300;

/**
 * POST /api/whatsapp/broadcast/process-scheduled
 *
 * Finds due scheduled broadcasts (`status = 'scheduled'` and `scheduled_at <= now()`)
 * and dispatches them through the atomic resume/delivery pipeline.
 *
 * Callable either by an authenticated account member (agent+) or by an
 * external cron job presenting `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization');
    const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    let accountFilter: string | null = null;
    if (!isCron) {
      const { accountId } = await requireRole('agent');
      accountFilter = accountId;
    }

    const admin = supabaseAdmin();
    const nowIso = new Date().toISOString();

    let query = admin
      .from('broadcasts')
      .select('id, account_id')
      .eq('status', 'scheduled')
      .lte('scheduled_at', nowIso)
      .order('scheduled_at', { ascending: true })
      .limit(10);

    if (accountFilter) {
      query = query.eq('account_id', accountFilter);
    }

    const { data: dueBroadcasts, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const triggered: string[] = [];

    for (const row of dueBroadcasts ?? []) {
      const claimed = await claimBroadcastDelivery(admin, row.account_id, row.id);
      if (!claimed) continue;

      try {
        const { plan } = await planBroadcastResume(
          admin,
          row.account_id,
          row.id,
          'pending',
        );
        await markBroadcastSending(admin, row.id);
        triggered.push(row.id);

        after(async () => {
          try {
            await deliverBroadcast(admin, plan);
          } catch (err) {
            console.error(
              '[broadcast-scheduler] delivery threw:',
              err instanceof Error ? err.message : err,
            );
            await finalizeBroadcastStatus(admin, row.id).catch(() => {});
          } finally {
            await releaseBroadcastDelivery(admin, row.id);
          }
        });
      } catch (err) {
        await releaseBroadcastDelivery(admin, row.id).catch(() => {});
        console.error(
          '[broadcast-scheduler] failed to plan scheduled broadcast:',
          row.id,
          err instanceof Error ? err.message : err,
        );
      }
    }

    return NextResponse.json({
      success: true,
      processed: triggered.length,
      broadcastIds: triggered,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
