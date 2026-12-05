'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Send,
  Settings2,
  Tags,
  Users,
  Hash,
  ExternalLink,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { useCan } from '@/hooks/use-can';
import { Tag } from '@/types';
import { Button } from '@/components/ui/button';
import { GatedButton } from '@/components/ui/gated-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Fast2SMSConfigDialog,
  type SmsConfigState,
} from '@/components/sms/fast2sms-config-dialog';

type AudienceType = 'tags' | 'all' | 'manual';

interface SmsCampaign {
  id: string;
  name: string;
  message: string;
  audience_type: AudienceType;
  tag_ids: string[];
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  status: string;
  fast2sms_request_id: string | null;
  error_message: string | null;
  created_at: string;
}

interface PreviewResult {
  totalContacts: number;
  validCount: number;
  invalidCount: number;
  sampleValid: { name: string | null; phone: string }[];
  sampleInvalid: { name: string | null; phone: string; reason: string }[];
}

function countSmsSegments(text: string): { chars: number; segments: number; isUnicode: boolean } {
  const chars = text.length;
  if (chars === 0) return { chars: 0, segments: 0, isUnicode: false };
  // Non-ASCII characters trigger UCS-2 (70 chars/segment, 67 concatenated)
  const isUnicode = /[^\x00-\x7F]/.test(text);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  const segments = chars <= singleLimit ? 1 : Math.ceil(chars / multiLimit);
  return { chars, segments, isUnicode };
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400';
    case 'partial':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-400';
    case 'failed':
      return 'border-red-500/40 bg-red-500/10 text-red-400';
    case 'sending':
      return 'border-blue-500/40 bg-blue-500/10 text-blue-400';
    default:
      return 'border-border bg-muted text-muted-foreground';
  }
}

export default function SmsPage() {
  const { canEditSettings, isDemo } = useAuth();
  const canSend = useCan('send-messages');

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<SmsConfigState>({ configured: false });
  const [configOpen, setConfigOpen] = useState(false);

  const [tags, setTags] = useState<Tag[]>([]);
  const [campaigns, setCampaigns] = useState<SmsCampaign[]>([]);

  // Composer state
  const [campaignName, setCampaignName] = useState('');
  const [audienceType, setAudienceType] = useState<AudienceType>('tags');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [manualNumbersText, setManualNumbersText] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  // Audience preview
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const manualNumbers = useMemo(
    () =>
      manualNumbersText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [manualNumbersText],
  );

  const smsStats = useMemo(() => countSmsSegments(message), [message]);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    if (isDemo) {
      setConfig({
        configured: true,
        provider: 'fast2sms',
        maskedApiKey: 'demo••••••••f2s9',
        defaultRoute: 'q',
        senderId: null,
        updatedAt: new Date().toISOString(),
      });
      setTags([
        { id: 'demo-tag-1', name: 'VIP Customers', color: '#10b981', created_at: new Date().toISOString() },
        { id: 'demo-tag-2', name: 'New Leads', color: '#3b82f6', created_at: new Date().toISOString() },
      ] as Tag[]);
      setCampaigns([
        {
          id: 'demo-sms-1',
          name: 'Weekend Flash Sale',
          message: 'Hi! Enjoy 20% off this weekend at SAAMPARK. Show code SAVE20 at checkout.',
          audience_type: 'tags',
          tag_ids: ['demo-tag-1'],
          total_recipients: 150,
          sent_count: 148,
          failed_count: 2,
          status: 'partial',
          fast2sms_request_id: 'f2s_demo_9821',
          error_message: null,
          created_at: new Date(Date.now() - 3600_000).toISOString(),
        },
        {
          id: 'demo-sms-2',
          name: 'Order Dispatch Alert',
          message: 'Your order has been dispatched and will arrive within 24 hours.',
          audience_type: 'all',
          tag_ids: [],
          total_recipients: 64,
          sent_count: 64,
          failed_count: 0,
          status: 'completed',
          fast2sms_request_id: 'f2s_demo_9710',
          error_message: null,
          created_at: new Date(Date.now() - 86400_000).toISOString(),
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const [cfgRes, campRes, tagsRes] = await Promise.all([
        fetch('/api/sms/config'),
        fetch('/api/sms/campaigns'),
        supabase.from('tags').select('*').order('name'),
      ]);

      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        setConfig(cfgData);
      }
      if (campRes.ok) {
        const campData = await campRes.json();
        setCampaigns(campData.campaigns ?? []);
      }
      setTags(tagsRes.data ?? []);
    } catch {
      toast.error('Failed to load SMS module');
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Refresh audience preview whenever audience selection changes
  useEffect(() => {
    let cancelled = false;

    async function fetchPreview() {
      if (audienceType === 'tags' && selectedTagIds.length === 0) {
        setPreview({
          totalContacts: 0,
          validCount: 0,
          invalidCount: 0,
          sampleValid: [],
          sampleInvalid: [],
        });
        return;
      }
      if (audienceType === 'manual' && manualNumbers.length === 0) {
        setPreview({
          totalContacts: 0,
          validCount: 0,
          invalidCount: 0,
          sampleValid: [],
          sampleInvalid: [],
        });
        return;
      }

      if (isDemo) {
        const count =
          audienceType === 'manual'
            ? manualNumbers.length
            : audienceType === 'all'
              ? 64
              : selectedTagIds.length * 42;
        setPreview({
          totalContacts: count,
          validCount: count,
          invalidCount: 0,
          sampleValid:
            audienceType === 'manual'
              ? manualNumbers.slice(0, 5).map((phone) => ({ name: null, phone }))
              : [
                  { name: 'Aarav Sharma', phone: '9876543210' },
                  { name: 'Priya Verma', phone: '9123456789' },
                ],
          sampleInvalid: [],
        });
        return;
      }

      setLoadingPreview(true);
      try {
        const res = await fetch('/api/sms/recipients/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audienceType,
            tagIds: selectedTagIds,
            manualNumbers,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setPreview(data);
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }

    const timer = setTimeout(fetchPreview, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [audienceType, selectedTagIds, manualNumbers, isDemo]);

  function toggleTag(tagId: string) {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  }

  async function handleSendSms(e: React.FormEvent) {
    e.preventDefault();
    if (!config.configured) {
      toast.error('Please connect Fast2SMS first');
      setConfigOpen(true);
      return;
    }
    if (!message.trim()) {
      toast.error('Enter a custom SMS message');
      return;
    }
    if (audienceType === 'tags' && selectedTagIds.length === 0) {
      toast.error('Select at least one contact tag');
      return;
    }
    if (!preview || preview.validCount === 0) {
      toast.error('No valid 10-digit mobile numbers found in selected audience');
      return;
    }

    setSending(true);
    if (isDemo) {
      const demoCampaign: SmsCampaign = {
        id: `demo-sms-${Date.now()}`,
        name: campaignName.trim() || `Demo SMS - ${new Date().toLocaleDateString('en-IN')}`,
        message: message.trim(),
        audience_type: audienceType,
        tag_ids: selectedTagIds,
        total_recipients: preview.validCount,
        sent_count: preview.validCount,
        failed_count: 0,
        status: 'completed',
        fast2sms_request_id: `f2s_demo_${Math.floor(1000 + Math.random() * 9000)}`,
        error_message: null,
        created_at: new Date().toISOString(),
      };
      setCampaigns((prev) => [demoCampaign, ...prev]);
      toast.success(`Demo SMS simulated for ${preview.validCount} recipient(s)`);
      setCampaignName('');
      setMessage('');
      setSending(false);
      return;
    }

    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campaignName.trim() || undefined,
          message: message.trim(),
          audienceType,
          tagIds: selectedTagIds,
          manualNumbers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to send SMS');
        if (data.campaign) {
          setCampaigns((prev) => [data.campaign, ...prev]);
        }
        return;
      }

      toast.success(
        `SMS sent to ${data.sent} recipient${data.sent === 1 ? '' : 's'}${
          data.failed > 0 ? ` (${data.failed} failed)` : ''
        }`,
      );
      setCampaignName('');
      setMessage('');
      if (data.campaign) {
        setCampaigns((prev) => [data.campaign, ...prev]);
      }
    } catch {
      toast.error('Network error while sending SMS');
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            SMS Broadcasts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Send custom SMS messages via Fast2SMS to contacts filtered by tags.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={config.configured ? 'outline' : 'default'}
            onClick={() => setConfigOpen(true)}
            className="gap-2"
          >
            {config.configured ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Fast2SMS Connected</span>
                <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
              </>
            ) : (
              <>
                <Settings2 className="h-4 w-4" />
                <span>Connect Fast2SMS</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {config.migrationRequired && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Database migration required</AlertTitle>
          <AlertDescription>
            Run <code>supabase/migrations/040_sms_fast2sms.sql</code> in your
            Supabase SQL Editor to create the SMS tables before saving your
            Fast2SMS key or sending campaigns.
          </AlertDescription>
        </Alert>
      )}

      {!config.configured && !config.migrationRequired && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Fast2SMS is not connected</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Add your Fast2SMS Dev API key to start sending custom SMS messages
              to your tagged contacts.
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfigOpen(true)}
            >
              Configure Fast2SMS
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Composer Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquareText className="h-4 w-4 text-primary" />
            New Custom SMS
          </CardTitle>
          <CardDescription>
            Choose your audience by contact tags, write a custom message, and
            send immediately via Fast2SMS.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSendSms} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sms-campaign-name">
                  Campaign Name <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="sms-campaign-name"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="e.g. Weekend Offer Alert"
                />
              </div>

              <div className="space-y-2">
                <Label>Audience Source</Label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAudienceType('tags')}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      audienceType === 'tags'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <Tags className="h-3.5 w-3.5" />
                    Contact Tags
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudienceType('all')}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      audienceType === 'all'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    All Contacts
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudienceType('manual')}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      audienceType === 'manual'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <Hash className="h-3.5 w-3.5" />
                    Manual
                  </button>
                </div>
              </div>
            </div>

            {/* Tag Selector */}
            {audienceType === 'tags' && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Select Contact Tags
                  </Label>
                  {tags.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setSelectedTagIds(tags.map((t) => t.id))}
                        className="text-primary hover:underline"
                      >
                        Select all
                      </button>
                      {selectedTagIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTagIds([])}
                          className="text-muted-foreground hover:text-foreground hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {tags.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No tags found. Create tags in{' '}
                    <Link href="/contacts" className="text-primary hover:underline">
                      Contacts
                    </Link>{' '}
                    or{' '}
                    <Link
                      href="/settings?tab=fields"
                      className="text-primary hover:underline"
                    >
                      Settings
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {tags.map((tag) => {
                      const active = selectedTagIds.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleTag(tag.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-primary bg-primary/15 text-primary'
                              : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: tag.color || '#6366f1' }}
                          />
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Manual Numbers */}
            {audienceType === 'manual' && (
              <div className="space-y-2">
                <Label htmlFor="manual-sms-numbers">
                  Mobile Numbers (comma or newline separated)
                </Label>
                <Textarea
                  id="manual-sms-numbers"
                  rows={3}
                  value={manualNumbersText}
                  onChange={(e) => setManualNumbersText(e.target.value)}
                  placeholder="9876543210, +91 91234 56789"
                />
              </div>
            )}

            {/* Live Recipient Preview */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                {loadingPreview ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    <span className="text-muted-foreground">
                      Calculating valid mobile numbers...
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-medium text-foreground">
                      {preview?.validCount ?? 0} valid recipient
                      {(preview?.validCount ?? 0) === 1 ? '' : 's'}
                    </span>
                    {(preview?.invalidCount ?? 0) > 0 && (
                      <span className="text-amber-400">
                        ({preview?.invalidCount} skipped — invalid/non-Indian number)
                      </span>
                    )}
                  </>
                )}
              </div>
              {preview && preview.sampleValid.length > 0 && (
                <span className="text-muted-foreground">
                  e.g.{' '}
                  {preview.sampleValid
                    .slice(0, 3)
                    .map((s) => (s.name ? `${s.name} (${s.phone})` : s.phone))
                    .join(', ')}
                </span>
              )}
            </div>

            {/* Custom Message */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="sms-custom-message">Custom Message</Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {smsStats.chars} chars · {smsStats.segments} SMS
                  {smsStats.isUnicode ? ' (Unicode)' : ''}
                </span>
              </div>
              <Textarea
                id="sms-custom-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your custom SMS message here..."
                required
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <GatedButton
                type="submit"
                canAct={canSend}
                gateReason="send SMS messages"
                disabled={
                  sending ||
                  !message.trim() ||
                  (preview?.validCount ?? 0) === 0
                }
                className="gap-2"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {sending
                  ? 'Sending SMS...'
                  : `Send SMS${
                      preview?.validCount ? ` (${preview.validCount})` : ''
                    }`}
              </GatedButton>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Campaign History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent SMS Broadcasts</CardTitle>
          <CardDescription>
            Delivery logs for SMS campaigns sent from this workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {campaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <MessageSquareText className="mb-2 h-8 w-8 text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">
                No SMS broadcasts yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Select contact tags above and send your first Fast2SMS campaign.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>Delivered</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {campaigns.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {c.message}
                      </TableCell>
                      <TableCell className="capitalize text-xs text-muted-foreground">
                        {c.audience_type === 'tags'
                          ? `${c.tag_ids?.length ?? 0} tag(s)`
                          : c.audience_type}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        <span className="text-emerald-400">{c.sent_count}</span>
                        {' / '}
                        <span>{c.total_recipients}</span>
                        {c.failed_count > 0 && (
                          <span className="ml-1 text-red-400">
                            ({c.failed_count} failed)
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`capitalize ${statusBadgeClass(c.status)}`}
                        >
                          {c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(c.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/sms/${c.id}`}
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          View
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Fast2SMSConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        config={config}
        canEdit={canEditSettings}
        onSaved={(next) => setConfig(next)}
      />
    </div>
  );
}
