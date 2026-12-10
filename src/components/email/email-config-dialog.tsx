'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import {
  EMAIL_PROVIDER_LIST,
  EMAIL_PROVIDER_PRESETS,
  type EmailProviderId,
} from '@/lib/email/provider-presets';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

export interface EmailConfigState {
  configured: boolean;
  migrationRequired?: boolean;
  provider?: EmailProviderId;
  fromName?: string | null;
  fromEmail?: string | null;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean;
  smtpUser?: string | null;
  maskedSecret?: string | null;
  updatedAt?: string | null;
}

interface EmailConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: EmailConfigState;
  isDemo?: boolean;
  onSaved: (nextConfig?: EmailConfigState) => void;
}

export function EmailConfigDialog({
  open,
  onOpenChange,
  config,
  isDemo = false,
  onSaved,
}: EmailConfigDialogProps) {
  const [provider, setProvider] = useState<EmailProviderId>(
    config.provider || 'gmail',
  );
  const [fromName, setFromName] = useState(config.fromName || '');
  const [fromEmail, setFromEmail] = useState(config.fromEmail || '');
  const [smtpHost, setSmtpHost] = useState(config.smtpHost || '');
  const [smtpPort, setSmtpPort] = useState(
    String(config.smtpPort || EMAIL_PROVIDER_PRESETS.gmail.defaultPort || 465),
  );
  const [smtpSecure, setSmtpSecure] = useState(config.smtpSecure ?? true);
  const [smtpUser, setSmtpUser] = useState(config.smtpUser || '');
  const [secret, setSecret] = useState('');

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const p = config.provider || 'gmail';
    const preset = EMAIL_PROVIDER_PRESETS[p];
    queueMicrotask(() => {
      setProvider(p);
      setFromName(config.fromName || '');
      setFromEmail(config.fromEmail || '');
      setSmtpHost(config.smtpHost || preset.defaultHost || '');
      setSmtpPort(String(config.smtpPort || preset.defaultPort || 465));
      setSmtpSecure(config.smtpSecure ?? preset.defaultSecure ?? true);
      setSmtpUser(config.smtpUser || '');
      setSecret('');
    });
  }, [open, config]);

  const preset = EMAIL_PROVIDER_PRESETS[provider];

  function handleProviderChange(next: EmailProviderId) {
    setProvider(next);
    const nextPreset = EMAIL_PROVIDER_PRESETS[next];
    if (nextPreset.mode === 'smtp') {
      setSmtpHost(nextPreset.defaultHost || '');
      setSmtpPort(String(nextPreset.defaultPort || 465));
      setSmtpSecure(nextPreset.defaultSecure ?? true);
    }
  }

  async function handleTest() {
    if (!fromEmail.trim()) {
      toast.error('Enter From Email first');
      return;
    }
    if (isDemo) {
      toast.success(`Demo connection verified (${preset.label})`);
      return;
    }
    setTesting(true);
    try {
      const res = await fetch('/api/email/config/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          fromName,
          fromEmail,
          smtpHost: provider === 'smtp' ? smtpHost : undefined,
          smtpPort: provider === 'smtp' ? Number(smtpPort) : undefined,
          smtpSecure: provider === 'smtp' ? smtpSecure : undefined,
          smtpUser: provider === 'smtp' ? smtpUser : undefined,
          secret,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error || 'Connection test failed');
        return;
      }
      toast.success('Email provider connection verified!');
    } catch {
      toast.error('Failed to test email connection');
    } finally {
      setTesting(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!fromEmail.trim()) {
      toast.error('From Email is required');
      return;
    }
    if (!config.configured && !secret.trim() && !isDemo) {
      toast.error(`${preset.secretLabel} is required`);
      return;
    }

    if (isDemo) {
      toast.success(`Demo email provider updated (${preset.label})`);
      onSaved({
        configured: true,
        provider,
        fromName: fromName.trim() || null,
        fromEmail: fromEmail.trim(),
        smtpHost: smtpHost.trim() || null,
        smtpPort: Number(smtpPort) || 465,
        smtpSecure,
        smtpUser: smtpUser.trim() || null,
        maskedSecret: '••••••••••••',
        updatedAt: new Date().toISOString(),
      });
      onOpenChange(false);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/email/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          fromName,
          fromEmail,
          smtpHost: provider === 'smtp' ? smtpHost : preset.defaultHost,
          smtpPort:
            provider === 'smtp' ? Number(smtpPort) || 465 : preset.defaultPort,
          smtpSecure:
            provider === 'smtp' ? smtpSecure : preset.defaultSecure ?? true,
          smtpUser: smtpUser.trim() || null,
          secret,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save email settings');
        return;
      }
      toast.success('Email provider saved');
      onSaved();
      onOpenChange(false);
    } catch {
      toast.error('Failed to save email settings');
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    if (isDemo) {
      toast.success('Demo email provider disconnected');
      onSaved({ configured: false });
      onOpenChange(false);
      return;
    }
    setDisconnecting(true);
    try {
      const res = await fetch('/api/email/config', { method: 'DELETE' });
      if (!res.ok) {
        toast.error('Failed to disconnect provider');
        return;
      }
      toast.success('Email provider disconnected');
      onSaved();
      onOpenChange(false);
    } catch {
      toast.error('Failed to disconnect provider');
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Configure Bulk Email Provider
          </DialogTitle>
          <DialogDescription>
            Connect Gmail using a 16-character App Password, or use any 3rd-party SMTP or Email API provider.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Email Provider</Label>
            <Select
              value={provider}
              onValueChange={(val) => handleProviderChange(val as EmailProviderId)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                {EMAIL_PROVIDER_LIST.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email-from-name">Sender Name</Label>
              <Input
                id="email-from-name"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                placeholder="Saampark Technology"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email-from-address">From Email *</Label>
              <Input
                id="email-from-address"
                type="email"
                required
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="you@gmail.com"
              />
            </div>
          </div>

          {provider === 'smtp' && (
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="smtp-host">SMTP Host *</Label>
                  <Input
                    id="smtp-host"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.hostinger.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="smtp-port">Port</Label>
                  <Input
                    id="smtp-port"
                    type="number"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="465"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="smtp-user">SMTP Username (optional)</Label>
                  <Input
                    id="smtp-user"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    placeholder="Defaults to From Email"
                  />
                </div>
                <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <Label htmlFor="smtp-secure" className="text-xs">
                    Use SSL/TLS
                  </Label>
                  <Switch
                    id="smtp-secure"
                    checked={smtpSecure}
                    onCheckedChange={setSmtpSecure}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email-secret">{preset.secretLabel}</Label>
            <Input
              id="email-secret"
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder={
                config.configured
                  ? `Saved (${config.maskedSecret || '••••••••'}) — enter to replace`
                  : preset.secretPlaceholder
              }
            />
            <p className="text-xs text-muted-foreground flex items-start gap-1.5 pt-1">
              <ShieldCheck className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
              <span>{preset.helpText}</span>
            </p>
          </div>

          <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              {config.configured && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleDisconnect}
                  disabled={disconnecting || saving}
                >
                  {disconnecting ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Disconnect
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={testing || saving}
              >
                {testing ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                )}
                Test Connection
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Save Provider
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
