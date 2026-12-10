'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Hash,
  Loader2,
  Mail,
  Send,
  Settings2,
  Tags,
  Upload,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { useCan } from '@/hooks/use-can';
import { Tag } from '@/types';
import { exportEmailsToCsv, parseEmailCsv } from '@/lib/email/csv';
import { EMAIL_PROVIDER_PRESETS } from '@/lib/email/provider-presets';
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
  EmailConfigDialog,
  type EmailConfigState,
} from '@/components/email/email-config-dialog';

type AudienceType = 'tags' | 'all' | 'manual' | 'csv';

interface EmailCampaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  provider: string;
  audience_type: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  status: string;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

interface PreviewRecipient {
  email: string;
  name: string | null;
}

interface PreviewResult {
  count: number;
  invalidCount: number;
  invalidEmails: string[];
  sample: PreviewRecipient[];
  recipients: PreviewRecipient[];
}

const DEMO_TAGS: Tag[] = [
  {
    id: 'demo-tag-1',
    user_id: 'demo-user',
    name: 'VIP Customers',
    color: '#10b981',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-tag-2',
    user_id: 'demo-user',
    name: 'Newsletter',
    color: '#3b82f6',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-tag-3',
    user_id: 'demo-user',
    name: 'Leads',
    color: '#f59e0b',
    created_at: new Date().toISOString(),
  },
];

const DEMO_CONTACTS: Array<{ name: string; email: string; tagIds: string[] }> = [
  { name: 'Aarav Sharma', email: 'aarav.sharma@example.com', tagIds: ['demo-tag-1', 'demo-tag-2'] },
  { name: 'Priya Verma', email: 'priya.verma@example.com', tagIds: ['demo-tag-1'] },
  { name: 'Rohan Mehta', email: 'rohan.mehta@example.com', tagIds: ['demo-tag-2', 'demo-tag-3'] },
  { name: 'Sneha Gupta', email: 'sneha.gupta@example.com', tagIds: ['demo-tag-3'] },
];

const DEMO_CAMPAIGNS: EmailCampaign[] = [
  {
    id: 'demo-email-1',
    name: 'Monthly Product Update',
    subject: 'Introducing Bulk Email & Automation Tools',
    body: 'Hi {{name}},\n\nWe have launched Bulk Email sending with Gmail App Password and custom SMTP support inside your dashboard.\n\nBest regards,\nSaampark Technology',
    provider: 'gmail',
    audience_type: 'all',
    total_recipients: 4,
    sent_count: 4,
    failed_count: 0,
    status: 'completed',
    error_message: null,
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
    completed_at: new Date(Date.now() - 86_390_000).toISOString(),
  },
  {
    id: 'demo-email-2',
    name: 'VIP Festive Offer',
    subject: 'Exclusive 20% Festive Discount for {{name}}',
    body: 'Hello {{name}},\n\nEnjoy 20% off on your annual renewal this week.\n\nWarm regards,\nSaampark Team',
    provider: 'gmail',
    audience_type: 'tags',
    total_recipients: 2,
    sent_count: 2,
    failed_count: 0,
    status: 'completed',
    error_message: null,
    created_at: new Date(Date.now() - 259_200_000).toISOString(),
    completed_at: new Date(Date.now() - 259_190_000).toISOString(),
  },
];

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
    case 'partial':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400';
    case 'failed':
      return 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400';
    case 'sending':
      return 'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400';
    default:
      return 'border-border bg-muted text-muted-foreground';
  }
}

function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function EmailPage() {
  const { canEditSettings, isDemo } = useAuth();
  const canSend = useCan('send-messages');
  const csvInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<EmailConfigState>({ configured: false });
  const [configOpen, setConfigOpen] = useState(false);

  const [tags, setTags] = useState<Tag[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);

  // Composer state
  const [campaignName, setCampaignName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [audienceType, setAudienceType] = useState<AudienceType>('tags');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [manualEmailsText, setManualEmailsText] = useState('');
  const [csvText, setCsvText] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [sending, setSending] = useState(false);

  // Audience preview
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const manualEmailsList = useMemo(
    () =>
      manualEmailsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [manualEmailsText],
  );

  const loadData = useCallback(async () => {
    if (isDemo) {
      queueMicrotask(() => {
        setConfig({
          configured: true,
          provider: 'gmail',
          fromName: 'Saampark Demo',
          fromEmail: 'demo@saamparktechnology.com',
          maskedSecret: '••••••••••••',
          updatedAt: new Date().toISOString(),
        });
        setTags(DEMO_TAGS);
        try {
          const saved = sessionStorage.getItem('demo_email_campaigns');
          if (saved) {
            setCampaigns(JSON.parse(saved) as EmailCampaign[]);
          } else {
            setCampaigns(DEMO_CAMPAIGNS);
          }
        } catch {
          setCampaigns(DEMO_CAMPAIGNS);
        }
        setLoading(false);
      });
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const [configRes, campaignsRes, tagsRes] = await Promise.all([
        fetch('/api/email/config'),
        fetch('/api/email/campaigns'),
        supabase.from('tags').select('*').order('name', { ascending: true }),
      ]);

      if (configRes.ok) {
        setConfig((await configRes.json()) as EmailConfigState);
      }
      if (campaignsRes.ok) {
        const payload = (await campaignsRes.json()) as { campaigns?: EmailCampaign[] };
        setCampaigns(payload.campaigns ?? []);
      }
      if (!tagsRes.error && tagsRes.data) {
        setTags(tagsRes.data as Tag[]);
      }
    } catch {
      toast.error('Failed to load Email workspace');
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Live audience preview
  useEffect(() => {
    if (isDemo) {
      queueMicrotask(() => {
        if (audienceType === 'csv') {
          const parsed = parseEmailCsv(csvText);
          setPreview({
            count: parsed.valid.length,
            invalidCount: parsed.invalid.length,
            invalidEmails: parsed.invalid,
            sample: parsed.valid.slice(0, 15),
            recipients: parsed.valid,
          });
          return;
        }
        if (audienceType === 'manual') {
          const parsed = parseEmailCsv(manualEmailsList.join('\n'));
          setPreview({
            count: parsed.valid.length,
            invalidCount: parsed.invalid.length,
            invalidEmails: parsed.invalid,
            sample: parsed.valid.slice(0, 15),
            recipients: parsed.valid,
          });
          return;
        }
        const matched =
          audienceType === 'all'
            ? DEMO_CONTACTS
            : DEMO_CONTACTS.filter((c) =>
                c.tagIds.some((tid) => selectedTagIds.includes(tid)),
              );
        const list = matched.map((c) => ({ email: c.email, name: c.name }));
        setPreview({
          count: list.length,
          invalidCount: 0,
          invalidEmails: [],
          sample: list.slice(0, 15),
          recipients: list,
        });
      });
      return;
    }

    if (audienceType === 'tags' && selectedTagIds.length === 0) {
      queueMicrotask(() => setPreview(null));
      return;
    }
    if (audienceType === 'manual' && manualEmailsList.length === 0) {
      queueMicrotask(() => setPreview(null));
      return;
    }
    if (audienceType === 'csv' && !csvText.trim()) {
      queueMicrotask(() => setPreview(null));
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await fetch('/api/email/recipients/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            audienceType,
            tagIds: selectedTagIds,
            manualEmails: manualEmailsList,
            csvText,
          }),
        });
        if (res.ok) {
          setPreview((await res.json()) as PreviewResult);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setPreview(null);
        }
      } finally {
        setPreviewLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isDemo, audienceType, selectedTagIds, manualEmailsList, csvText]);

  function toggleTag(id: string) {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setCsvFileName(file.name);
    setAudienceType('csv');
    const parsed = parseEmailCsv(text);
    toast.success(
      `Imported ${parsed.valid.length} valid email(s)${
        parsed.invalid.length > 0 ? ` (${parsed.invalid.length} invalid skipped)` : ''
      }`,
    );
    e.target.value = '';
  }

  function handleExportRecipientsCsv() {
    const rows = preview?.recipients ?? [];
    const csv = exportEmailsToCsv(
      rows.map((r) => ({ email: r.email, name: r.name })),
    );
    downloadCsvFile('email-recipients.csv', csv);
    toast.success(
      rows.length > 0
        ? `Exported ${rows.length} recipient(s) to CSV`
        : 'Exported empty email CSV template',
    );
  }

  function handleExportCampaignsCsv() {
    const header = 'Name,Subject,Provider,Audience,Total,Sent,Failed,Status,Created At';
    const lines = campaigns.map((c) =>
      [
        `"${(c.name || '').replace(/"/g, '""')}"`,
        `"${(c.subject || '').replace(/"/g, '""')}"`,
        c.provider,
        c.audience_type,
        c.total_recipients,
        c.sent_count,
        c.failed_count,
        c.status,
        c.created_at,
      ].join(','),
    );
    downloadCsvFile('email-campaigns.csv', [header, ...lines].join('\n'));
    toast.success('Exported email campaigns CSV');
  }

  async function handleSend() {
    if (!config.configured) {
      toast.error('Please configure an Email Provider first');
      setConfigOpen(true);
      return;
    }
    if (!subject.trim()) {
      toast.error('Email subject is required');
      return;
    }
    if (!body.trim()) {
      toast.error('Email message body is required');
      return;
    }
    if (!preview || preview.count === 0) {
      toast.error('No valid email recipients selected');
      return;
    }

    if (isDemo) {
      setSending(true);
      setTimeout(() => {
        const newCampaign: EmailCampaign = {
          id: `demo-email-${Date.now()}`,
          name:
            campaignName.trim() ||
            `Email - ${new Date().toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}`,
          subject: subject.trim(),
          body: body.trim(),
          provider: config.provider || 'gmail',
          audience_type: audienceType,
          total_recipients: preview.count,
          sent_count: preview.count,
          failed_count: 0,
          status: 'completed',
          error_message: null,
          created_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
        };
        const updated = [newCampaign, ...campaigns];
        setCampaigns(updated);
        try {
          sessionStorage.setItem('demo_email_campaigns', JSON.stringify(updated));
        } catch {
          // ignore storage quota errors
        }
        toast.success(`Demo Bulk Email sent to ${preview.count} recipient(s)!`);
        setCampaignName('');
        setSubject('');
        setBody('');
        setSending(false);
      }, 500);
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campaignName.trim() || undefined,
          subject: subject.trim(),
          body: body.trim(),
          audienceType,
          tagIds: selectedTagIds,
          manualEmails: manualEmailsList,
          csvText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to send bulk email');
        return;
      }
      toast.success(
        `Sent ${data.sentCount} email(s)${
          data.failedCount > 0 ? ` (${data.failedCount} failed)` : ''
        }`,
      );
      setCampaignName('');
      setSubject('');
      setBody('');
      await loadData();
    } catch {
      toast.error('Failed to send bulk email');
    } finally {
      setSending(false);
    }
  }

  const activeProviderLabel =
    config.provider && config.provider in EMAIL_PROVIDER_PRESETS
      ? EMAIL_PROVIDER_PRESETS[config.provider].label
      : 'Not Connected';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Mail className="h-6 w-6 text-primary" />
            Bulk Email
          </h1>
          <p className="text-sm text-muted-foreground">
            Send bulk emails using Gmail App Password or 3rd-party SMTP / Email APIs with CSV import &amp; export.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {config.configured ? (
            <Badge
              variant="outline"
              className="gap-1.5 border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-3 py-1"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {activeProviderLabel} ({config.fromEmail})
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3 py-1"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Provider Not Connected
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfigOpen(true)}
            disabled={!canEditSettings && !isDemo}
          >
            <Settings2 className="mr-1.5 h-4 w-4" />
            Configure Email
          </Button>
        </div>
      </div>

      {config.migrationRequired && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Database migration required</AlertTitle>
          <AlertDescription>
            Run <code>supabase/migrations/041_email_bulk_mail.sql</code> in your Supabase SQL Editor to enable Bulk Email storage.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Composer */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Compose Bulk Email</CardTitle>
            <CardDescription>
              Use <code>{'{{name}}'}</code> in the subject or body to personalize each email.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email-campaign-name">Campaign Name (optional)</Label>
              <Input
                id="email-campaign-name"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="e.g., Q4 Newsletter"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email-subject">Subject *</Label>
              <Input
                id="email-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Special update for {{name}}"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email-body">Message Body *</Label>
              <Textarea
                id="email-body"
                rows={9}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Hi {{name}},&#10;&#10;Write your bulk email message here..."
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                Recipients ready:{' '}
                <span className="font-semibold text-foreground">
                  {previewLoading ? 'Calculating…' : preview?.count ?? 0}
                </span>
              </p>
              <GatedButton
                canAct={canSend || isDemo}
                gateReason="send bulk emails"
                onClick={handleSend}
                disabled={sending || !subject.trim() || !body.trim()}
              >
                {sending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-2 h-4 w-4" />
                )}
                Send Bulk Email
              </GatedButton>
            </div>
          </CardContent>
        </Card>

        {/* Right: Audience + Import/Export CSV */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Audience &amp; CSV</CardTitle>
                <CardDescription>
                  Select contacts or import/export email lists as CSV.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportRecipientsCsv}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button
                type="button"
                variant={audienceType === 'tags' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAudienceType('tags')}
                className="justify-start"
              >
                <Tags className="mr-1.5 h-3.5 w-3.5" />
                Tags
              </Button>
              <Button
                type="button"
                variant={audienceType === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAudienceType('all')}
                className="justify-start"
              >
                <Users className="mr-1.5 h-3.5 w-3.5" />
                All
              </Button>
              <Button
                type="button"
                variant={audienceType === 'manual' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAudienceType('manual')}
                className="justify-start"
              >
                <Hash className="mr-1.5 h-3.5 w-3.5" />
                Manual
              </Button>
              <Button
                type="button"
                variant={audienceType === 'csv' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAudienceType('csv')}
                className="justify-start"
              >
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                CSV
              </Button>
            </div>

            {audienceType === 'tags' && (
              <div className="space-y-2">
                <Label>Select Contact Tags</Label>
                {tags.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No tags found. Create tags in Contacts first.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => {
                      const active = selectedTagIds.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleTag(tag.id)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-background hover:bg-muted'
                          }`}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {audienceType === 'all' && (
              <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                Targets all contacts in your workspace that have a valid email address.
              </p>
            )}

            {audienceType === 'manual' && (
              <div className="space-y-1.5">
                <Label htmlFor="manual-emails">
                  Email Addresses (comma or newline separated)
                </Label>
                <Textarea
                  id="manual-emails"
                  rows={5}
                  value={manualEmailsText}
                  onChange={(e) => setManualEmailsText(e.target.value)}
                  placeholder="alice@example.com&#10;bob@company.com"
                />
              </div>
            )}

            {audienceType === 'csv' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label>Import CSV File</Label>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={handleCsvFileChange}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => csvInputRef.current?.click()}
                  >
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                    {csvFileName ? 'Replace CSV' : 'Upload CSV'}
                  </Button>
                </div>
                {csvFileName && (
                  <p className="text-xs text-muted-foreground">
                    Loaded file: <span className="font-medium text-foreground">{csvFileName}</span>
                  </p>
                )}
                <Textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="email,name&#10;john@example.com,John Doe&#10;jane@example.com,Jane Smith"
                />
              </div>
            )}

            {/* Preview summary */}
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">
                  Resolved Recipients
                </span>
                <span className="font-semibold">
                  {previewLoading ? 'Checking…' : `${preview?.count ?? 0} valid`}
                  {preview && preview.invalidCount > 0
                    ? ` · ${preview.invalidCount} invalid`
                    : ''}
                </span>
              </div>
              {preview && preview.sample.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
                  {preview.sample.map((r) => (
                    <div
                      key={r.email}
                      className="flex items-center justify-between text-muted-foreground"
                    >
                      <span className="truncate text-foreground">{r.email}</span>
                      {r.name && <span className="truncate ml-2">{r.name}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Campaigns */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Email Campaigns</CardTitle>
              <CardDescription>
                Delivery history and recipient logs for your bulk email sends.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCampaignsCsv}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export Campaigns CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading email campaigns…
            </div>
          ) : campaigns.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No bulk email campaigns sent yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Sent / Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {campaigns.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="max-w-[220px] truncate text-muted-foreground">
                        {c.subject}
                      </TableCell>
                      <TableCell className="uppercase text-xs">
                        {c.provider}
                      </TableCell>
                      <TableCell>
                        {c.sent_count} / {c.total_recipients}
                        {c.failed_count > 0 && (
                          <span className="ml-1 text-xs text-red-500">
                            ({c.failed_count} failed)
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={statusBadgeClass(c.status)}
                        >
                          {c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(c.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/email/${c.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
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

      <EmailConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        config={config}
        isDemo={isDemo}
        onSaved={(next) => {
          if (next) {
            setConfig(next);
          } else {
            void loadData();
          }
        }}
      />
    </div>
  );
}
