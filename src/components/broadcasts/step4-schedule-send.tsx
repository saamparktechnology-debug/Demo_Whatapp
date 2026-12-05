'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { MessageTemplate } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ArrowLeft, Send, Loader2, Users, Save, CalendarClock, Clock } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useTranslations } from 'next-intl';

interface AudienceConfig {
  type: string;
  tagIds?: string[];
  csvContacts?: { phone: string; name?: string }[];
}

interface Step4Props {
  name: string;
  onNameChange: (name: string) => void;
  template: MessageTemplate;
  audience: AudienceConfig;
  onSend: (scheduledAt?: string) => void;
  onSaveDraft?: () => void;
  onBack: () => void;
  isProcessing: boolean;
  progress: number;
}

function getDefaultScheduleDateTime(): {
  date: string;
  hour12: string;
  minute: string;
  meridiem: 'AM' | 'PM';
} {
  const d = new Date(Date.now() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const rawHour = d.getHours();
  const meridiem: 'AM' | 'PM' = rawHour >= 12 ? 'PM' : 'AM';
  const h12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    hour12: pad(h12),
    minute: pad(d.getMinutes()),
    meridiem,
  };
}

function to24Hour(hour12: string, meridiem: 'AM' | 'PM'): string {
  const h = Number(hour12);
  let h24 = h % 12;
  if (meridiem === 'PM') h24 += 12;
  return String(h24).padStart(2, '0');
}

const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function Step4ScheduleSend({
  name,
  onNameChange,
  template,
  audience,
  onSend,
  onSaveDraft,
  onBack,
  isProcessing,
  progress,
}: Step4Props) {
  const t = useTranslations('Broadcasts.wizard');
  const { isDemo } = useAuth();
  const [showConfirm, setShowConfirm] = useState(false);
  const [estimatedReach, setEstimatedReach] = useState<number>(0);
  const [loadingReach, setLoadingReach] = useState(true);
  const [deliveryMode, setDeliveryMode] = useState<'now' | 'schedule'>('now');
  const [scheduleDate, setScheduleDate] = useState(() => getDefaultScheduleDateTime().date);
  const [scheduleHour, setScheduleHour] = useState(() => getDefaultScheduleDateTime().hour12);
  const [scheduleMinute, setScheduleMinute] = useState(() => getDefaultScheduleDateTime().minute);
  const [scheduleMeridiem, setScheduleMeridiem] = useState<'AM' | 'PM'>(() => getDefaultScheduleDateTime().meridiem);

  useEffect(() => {
    async function calculateReach() {
      setLoadingReach(true);
      try {
        if (isDemo) {
          if (audience.type === 'csv' && audience.csvContacts) {
            setEstimatedReach(audience.csvContacts.length);
          } else if (audience.type === 'tags') {
            setEstimatedReach((audience.tagIds?.length ?? 1) * 42);
          } else {
            setEstimatedReach(64);
          }
          return;
        }

        const supabase = createClient();

        if (audience.type === 'all') {
          const { count } = await supabase
            .from('contacts')
            .select('*', { count: 'exact', head: true });
          setEstimatedReach(count ?? 0);
        } else if (audience.type === 'tags' && audience.tagIds && audience.tagIds.length > 0) {
          const { data: contactTags } = await supabase
            .from('contact_tags')
            .select('contact_id')
            .in('tag_id', audience.tagIds);

          const uniqueIds = new Set((contactTags ?? []).map((ct) => ct.contact_id));
          setEstimatedReach(uniqueIds.size);
        } else if (audience.type === 'csv' && audience.csvContacts) {
          setEstimatedReach(audience.csvContacts.length);
        } else {
          setEstimatedReach(0);
        }
      } finally {
        setLoadingReach(false);
      }
    }

    calculateReach();
  }, [audience, isDemo]);

  const scheduledDateObj =
    deliveryMode === 'schedule' && scheduleDate && scheduleHour && scheduleMinute
      ? new Date(`${scheduleDate}T${to24Hour(scheduleHour, scheduleMeridiem)}:${scheduleMinute}`)
      : null;
  const isScheduleValid =
    deliveryMode === 'now' ||
    (scheduledDateObj !== null &&
      !Number.isNaN(scheduledDateObj.getTime()) &&
      scheduledDateObj.getTime() > Date.now());
  const scheduleError =
    deliveryMode === 'schedule' && !isScheduleValid
      ? 'Please choose a future date and time.'
      : null;
  const todayStr = (() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  })();

  const audienceLabel =
    audience.type === 'all'
      ? t('scheduleSend.audienceAll')
      : audience.type === 'tags'
        ? t('scheduleSend.audienceTags')
        : audience.type === 'csv'
          ? t('scheduleSend.audienceCsv')
          : t('scheduleSend.audienceField');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{t('scheduleSend.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('scheduleSend.subtitle')}
        </p>
      </div>

      {/* Broadcast Name */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-foreground">{t('scheduleSend.broadcastName')}</label>
        <Input
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={t('scheduleSend.broadcastNamePlaceholder')}
          className="border-border bg-muted text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {/* Summary Card */}
      <div className="rounded-xl border border-border bg-card/50 p-4 space-y-3">
        <p className="text-sm font-medium text-foreground">{t('scheduleSend.summary')}</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">{t('scheduleSend.template')}</p>
            <p className="text-foreground">{template.name}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('scheduleSend.audience')}</p>
            <p className="text-foreground">{audienceLabel}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Estimated Reach</p>
            <div className="flex items-center gap-1.5">
              {loadingReach ? (
                <Loader2 className="h-3 w-3 animate-spin text-primary" />
              ) : (
                <>
                  <Users className="h-3.5 w-3.5 text-primary" />
                  <p className="font-medium text-foreground">{estimatedReach.toLocaleString()}</p>
                </>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Language</p>
            <p className="text-foreground">{template.language ?? 'en_US'}</p>
          </div>
        </div>
      </div>

      {/* Delivery Timing */}
      <div className="rounded-xl border border-border bg-card/50 p-4 space-y-4">
        <p className="text-sm font-medium text-foreground">Delivery Timing</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setDeliveryMode('now')}
            className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
              deliveryMode === 'now'
                ? 'border-primary bg-primary/10'
                : 'border-border bg-muted/40 hover:bg-muted'
            }`}
          >
            <Send className={`mt-0.5 h-4 w-4 shrink-0 ${deliveryMode === 'now' ? 'text-primary' : 'text-muted-foreground'}`} />
            <div>
              <p className="text-sm font-medium text-foreground">Send Now</p>
              <p className="text-xs text-muted-foreground">Deliver immediately to all recipients</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryMode('schedule')}
            className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
              deliveryMode === 'schedule'
                ? 'border-primary bg-primary/10'
                : 'border-border bg-muted/40 hover:bg-muted'
            }`}
          >
            <CalendarClock className={`mt-0.5 h-4 w-4 shrink-0 ${deliveryMode === 'schedule' ? 'text-primary' : 'text-muted-foreground'}`} />
            <div>
              <p className="text-sm font-medium text-foreground">Schedule</p>
              <p className="text-xs text-muted-foreground">Pick a future date and time</p>
            </div>
          </button>
        </div>

        {deliveryMode === 'schedule' && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="broadcast-schedule-date" className="mb-1.5 block text-xs font-medium text-foreground">
                  Date
                </label>
                <Input
                  id="broadcast-schedule-date"
                  type="date"
                  min={todayStr}
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="h-9 border-input bg-background text-foreground shadow-xs"
                />
              </div>
              <div>
                <label htmlFor="broadcast-schedule-hour" className="mb-1.5 block text-xs font-medium text-foreground">
                  Time (12-hour)
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    id="broadcast-schedule-hour"
                    aria-label="Hour"
                    value={scheduleHour}
                    onChange={(e) => setScheduleHour(e.target.value)}
                    className="h-9 flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    {HOURS_12.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <span className="text-sm font-semibold text-muted-foreground">:</span>
                  <select
                    id="broadcast-schedule-minute"
                    aria-label="Minute"
                    value={scheduleMinute}
                    onChange={(e) => setScheduleMinute(e.target.value)}
                    className="h-9 flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    {MINUTES_60.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <div className="inline-flex h-9 shrink-0 overflow-hidden rounded-md border border-input bg-background shadow-xs">
                    {(['AM', 'PM'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setScheduleMeridiem(period)}
                        className={`px-2.5 text-xs font-semibold transition-colors ${
                          scheduleMeridiem === period
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-muted'
                        }`}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {scheduleError ? (
              <p className="text-xs text-red-500">{scheduleError}</p>
            ) : scheduledDateObj ? (
              <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <Clock className="h-3.5 w-3.5" />
                Scheduled for{' '}
                {scheduledDateObj.toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  hour12: true,
                })}
              </p>
            ) : null}
          </div>
        )}
      </div>

      {/* Processing overlay */}
      {isProcessing && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <p className="text-sm font-medium text-foreground">{t('scheduleSend.sending')}</p>
            </div>
            <span className="text-xs font-medium text-primary">{progress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted">
            <div
              className="h-1.5 rounded-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <Button
          variant="outline"
          onClick={onBack}
          disabled={isProcessing}
          className="border-border text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Button>

        <div className="flex items-center gap-2">
          {onSaveDraft && (
            <Button
              variant="outline"
              onClick={onSaveDraft}
              disabled={!name.trim() || isProcessing}
              className="border-border text-muted-foreground hover:bg-muted disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {t('scheduleSend.saveDraft')}
            </Button>
          )}

          <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
          <DialogTrigger
            render={
              <Button
                disabled={!name.trim() || isProcessing || !isScheduleValid}
                className="bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              />
            }
          >
            {deliveryMode === 'schedule' ? (
              <>
                <CalendarClock className="h-4 w-4" />
                Schedule Broadcast
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                {t('scheduleSend.sendNow')}
              </>
            )}
          </DialogTrigger>
          <DialogContent className="border-border bg-popover sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-popover-foreground">
                {deliveryMode === 'schedule' ? 'Confirm Scheduled Broadcast' : 'Confirm Broadcast'}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {deliveryMode === 'schedule' && scheduledDateObj ? (
                  <>
                    You are about to schedule this broadcast for{' '}
                    <span className="font-medium text-popover-foreground">{scheduledDateObj.toLocaleString()}</span>{' '}
                    to{' '}
                    <span className="font-medium text-popover-foreground">{estimatedReach.toLocaleString()}</span>{' '}
                    contacts using the{' '}
                    <span className="font-medium text-popover-foreground">{template.name}</span> template.
                  </>
                ) : (
                  <>
                    You are about to send this broadcast to{' '}
                    <span className="font-medium text-popover-foreground">{estimatedReach.toLocaleString()}</span>{' '}
                    contacts using the{' '}
                    <span className="font-medium text-popover-foreground">{template.name}</span> template.
                    This action cannot be undone.
                  </>
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowConfirm(false)}
                className="border-border text-muted-foreground"
              >
                {t('cancel')}
              </Button>
              <Button
                onClick={() => {
                  setShowConfirm(false);
                  if (deliveryMode === 'schedule' && scheduledDateObj) {
                    onSend(scheduledDateObj.toISOString());
                  } else {
                    onSend();
                  }
                }}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {deliveryMode === 'schedule' ? (
                  <>
                    <CalendarClock className="h-4 w-4" />
                    Schedule Broadcast
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    {t('scheduleSend.sendNow')}
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>
    </div>
  );
}
