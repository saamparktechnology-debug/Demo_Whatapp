'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { exportEmailsToCsv } from '@/lib/email/csv';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

interface CampaignDetail {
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
  created_at: string;
}

interface RecipientRow {
  id: string;
  email: string;
  name: string | null;
  status: string;
  error_message: string | null;
  sent_at: string | null;
}

export default function EmailCampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const { isDemo } = useAuth();

  const [loading, setLoading] = useState(true);
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [recipients, setRecipients] = useState<RecipientRow[]>([]);

  useEffect(() => {
    const id = params?.id;
    if (!id) return;

    if (isDemo) {
      queueMicrotask(() => {
        let found: CampaignDetail | null = null;
        try {
          const saved = sessionStorage.getItem('demo_email_campaigns');
          if (saved) {
            const list = JSON.parse(saved) as CampaignDetail[];
            found = list.find((c) => c.id === id) ?? null;
          }
        } catch {
          found = null;
        }
        setCampaign(
          found ?? {
            id,
            name: 'Demo Email Campaign',
            subject: 'Introducing Bulk Email & Automation Tools',
            body: 'Hi {{name}},\n\nWelcome to Saampark Bulk Email.',
            provider: 'gmail',
            audience_type: 'all',
            total_recipients: 2,
            sent_count: 2,
            failed_count: 0,
            status: 'completed',
            created_at: new Date().toISOString(),
          },
        );
        setRecipients([
          {
            id: 'r1',
            email: 'aarav.sharma@example.com',
            name: 'Aarav Sharma',
            status: 'sent',
            error_message: null,
            sent_at: new Date().toISOString(),
          },
          {
            id: 'r2',
            email: 'priya.verma@example.com',
            name: 'Priya Verma',
            status: 'sent',
            error_message: null,
            sent_at: new Date().toISOString(),
          },
        ]);
        setLoading(false);
      });
      return;
    }

    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/email/campaigns/${id}`);
        if (!res.ok) {
          toast.error('Failed to load email campaign');
          return;
        }
        const data = (await res.json()) as {
          campaign: CampaignDetail;
          recipients: RecipientRow[];
        };
        if (!cancelled) {
          setCampaign(data.campaign);
          setRecipients(data.recipients ?? []);
        }
      } catch {
        toast.error('Failed to load email campaign');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [params?.id, isDemo]);

  function handleExportCsv() {
    const csv = exportEmailsToCsv(
      recipients.map((r) => ({
        email: r.email,
        name: r.name,
        status: r.status,
        error: r.error_message,
      })),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `email-campaign-${campaign?.id ?? 'logs'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Exported campaign recipients CSV');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading campaign…
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="space-y-4">
        <Link
          href="/email"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Bulk Email
        </Link>
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Email campaign not found.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/email"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Bulk Email
          </Link>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Mail className="h-6 w-6 text-primary" />
            {campaign.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Subject: <span className="text-foreground font-medium">{campaign.subject}</span>
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={handleExportCsv}>
          <Download className="mr-1.5 h-4 w-4" />
          Export Recipients CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Recipients</CardDescription>
            <CardTitle className="text-2xl">{campaign.total_recipients}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sent</CardDescription>
            <CardTitle className="text-2xl text-emerald-600 dark:text-emerald-400">
              {campaign.sent_count}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Failed</CardDescription>
            <CardTitle className="text-2xl text-red-600 dark:text-red-400">
              {campaign.failed_count}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Provider</CardDescription>
            <CardTitle className="text-2xl uppercase">{campaign.provider}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recipient Delivery Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Sent At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recipients.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.email}</TableCell>
                    <TableCell>{r.name || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{r.status}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[260px] truncate text-xs text-muted-foreground">
                      {r.error_message || 'Delivered'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.sent_at ? new Date(r.sent_at).toLocaleString() : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
