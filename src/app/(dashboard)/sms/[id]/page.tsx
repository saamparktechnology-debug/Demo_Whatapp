'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
  message: string;
  route: string;
  audience_type: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  status: string;
  fast2sms_request_id: string | null;
  error_message: string | null;
  created_at: string;
}

interface RecipientRow {
  id: string;
  contact_name: string | null;
  phone: string;
  status: string;
  error_message: string | null;
  sent_at: string | null;
}

export default function SmsCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [loading, setLoading] = useState(true);
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [recipients, setRecipients] = useState<RecipientRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/sms/campaigns/${id}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Failed to load campaign');
          return;
        }
        setCampaign(data.campaign);
        setRecipients(data.recipients ?? []);
      } catch {
        setError('Network error loading campaign');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="space-y-4">
        <Link
          href="/sms"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to SMS
        </Link>
        <p className="text-sm text-red-400">{error || 'Campaign not found'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <Link
            href="/sms"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to SMS
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {campaign.name}
          </h1>
          <p className="text-xs text-muted-foreground">
            Sent {new Date(campaign.created_at).toLocaleString()}
            {campaign.fast2sms_request_id
              ? ` · Fast2SMS Request ID: ${campaign.fast2sms_request_id}`
              : ''}
          </p>
        </div>

        <Badge variant="outline" className="capitalize">
          {campaign.status}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Recipients</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {campaign.total_recipients}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sent</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-400">
              {campaign.sent_count}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Failed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-red-400">
              {campaign.failed_count}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Message Content</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-3 text-sm text-foreground">
            {campaign.message}
          </p>
          {campaign.error_message && (
            <p className="mt-2 text-xs text-red-400">
              Error: {campaign.error_message}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recipients</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contact</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recipients.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.contact_name || '—'}
                    </TableCell>
                    <TableCell className="tabular-nums">{r.phone}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          r.status === 'sent'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                            : 'border-red-500/40 bg-red-500/10 text-red-400'
                        }
                      >
                        {r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.error_message ||
                        (r.sent_at
                          ? `Sent at ${new Date(r.sent_at).toLocaleTimeString()}`
                          : '—')}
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
