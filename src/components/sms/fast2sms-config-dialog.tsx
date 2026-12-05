'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface SmsConfigState {
  configured: boolean;
  provider?: string;
  maskedApiKey?: string | null;
  defaultRoute?: string;
  senderId?: string | null;
  updatedAt?: string | null;
  migrationRequired?: boolean;
}

interface Fast2SMSConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: SmsConfigState;
  canEdit: boolean;
  onSaved: (next: SmsConfigState) => void;
}

export function Fast2SMSConfigDialog({
  open,
  onOpenChange,
  config,
  canEdit,
  onSaved,
}: Fast2SMSConfigDialogProps) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [balanceInfo, setBalanceInfo] = useState<{
    wallet: string;
    smsCount: number;
  } | null>(null);

  async function handleTest() {
    setTesting(true);
    setBalanceInfo(null);
    try {
      const res = await fetch('/api/sms/config/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error || 'Fast2SMS verification failed');
        return;
      }
      setBalanceInfo({ wallet: data.wallet, smsCount: data.smsCount });
      toast.success(`Fast2SMS connected — Wallet: ₹${data.wallet}`);
    } catch {
      toast.error('Failed to reach Fast2SMS test endpoint');
    } finally {
      setTesting(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim()) {
      toast.error('Please enter your Fast2SMS API key');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/sms/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          defaultRoute: 'q',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save Fast2SMS settings');
        return;
      }
      toast.success('Fast2SMS API key saved');
      setApiKey('');
      onSaved(data);
      onOpenChange(false);
    } catch {
      toast.error('Network error while saving Fast2SMS config');
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setDeleting(true);
    try {
      const res = await fetch('/api/sms/config', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to disconnect Fast2SMS');
        return;
      }
      setBalanceInfo(null);
      setApiKey('');
      toast.success('Fast2SMS disconnected');
      onSaved(data);
      onOpenChange(false);
    } catch {
      toast.error('Network error while disconnecting');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            Fast2SMS Integration
          </DialogTitle>
          <DialogDescription>
            Connect your Fast2SMS account using your Dev API Authorization key.
            Custom messages are sent via Fast2SMS Quick SMS (<code>route=q</code>).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          {config.configured && (
            <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Connected ({config.maskedApiKey})
              </span>
              {balanceInfo && (
                <span className="flex items-center gap-1 font-medium">
                  <Wallet className="h-3.5 w-3.5" />₹{balanceInfo.wallet}
                </span>
              )}
            </div>
          )}

          {!config.configured && balanceInfo && (
            <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Key verified
              </span>
              <span className="flex items-center gap-1 font-medium">
                <Wallet className="h-3.5 w-3.5" />₹{balanceInfo.wallet}
              </span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="fast2sms-api-key">
              {config.configured ? 'New Fast2SMS API Key' : 'Fast2SMS API Key'}
            </Label>
            <div className="relative">
              <Input
                id="fast2sms-api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  config.configured
                    ? 'Enter new API key to replace existing'
                    : 'Paste your Fast2SMS Dev API key'
                }
                disabled={!canEdit || saving}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Find this in Fast2SMS Dashboard → Dev API. Ensure Quick API Access
              is enabled for custom messages.
            </p>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={testing || (!apiKey.trim() && !config.configured)}
              >
                {testing && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Check Balance
              </Button>
              {config.configured && canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleDisconnect}
                  disabled={deleting}
                  className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              {canEdit && (
                <Button type="submit" size="sm" disabled={saving || !apiKey.trim()}>
                  {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Save Key
                </Button>
              )}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
