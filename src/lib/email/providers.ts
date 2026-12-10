import nodemailer from 'nodemailer';

export type EmailProviderId =
  | 'gmail'
  | 'outlook'
  | 'zoho'
  | 'brevo'
  | 'smtp'
  | 'resend'
  | 'sendgrid';

export interface EmailProviderPreset {
  id: EmailProviderId;
  label: string;
  mode: 'smtp' | 'api';
  defaultHost?: string;
  defaultPort?: number;
  defaultSecure?: boolean;
  secretLabel: string;
  secretPlaceholder: string;
  helpText: string;
}

export const EMAIL_PROVIDER_PRESETS: Record<EmailProviderId, EmailProviderPreset> = {
  gmail: {
    id: 'gmail',
    label: 'Gmail (App Password)',
    mode: 'smtp',
    defaultHost: 'smtp.gmail.com',
    defaultPort: 465,
    defaultSecure: true,
    secretLabel: 'Gmail App Password (16 characters)',
    secretPlaceholder: 'xxxx xxxx xxxx xxxx',
    helpText:
      'Enable 2-Step Verification on your Google Account, then generate a 16-character App Password under Security → App passwords.',
  },
  outlook: {
    id: 'outlook',
    label: 'Outlook / Microsoft 365',
    mode: 'smtp',
    defaultHost: 'smtp-mail.outlook.com',
    defaultPort: 587,
    defaultSecure: false,
    secretLabel: 'App Password / Account Password',
    secretPlaceholder: 'Enter Outlook password or App Password',
    helpText: 'Uses smtp-mail.outlook.com on port 587 (STARTTLS).',
  },
  zoho: {
    id: 'zoho',
    label: 'Zoho Mail',
    mode: 'smtp',
    defaultHost: 'smtp.zoho.in',
    defaultPort: 465,
    defaultSecure: true,
    secretLabel: 'Zoho App Password',
    secretPlaceholder: 'Enter Zoho App Password',
    helpText: 'Uses smtp.zoho.in on port 465 (SSL). Generate an App Password in Zoho Security settings.',
  },
  brevo: {
    id: 'brevo',
    label: 'Brevo (Sendinblue) SMTP',
    mode: 'smtp',
    defaultHost: 'smtp-relay.brevo.com',
    defaultPort: 587,
    defaultSecure: false,
    secretLabel: 'Brevo SMTP Key',
    secretPlaceholder: 'xsmtpsib-...',
    helpText: 'Uses smtp-relay.brevo.com on port 587 with your Brevo login email and SMTP key.',
  },
  smtp: {
    id: 'smtp',
    label: 'Custom SMTP (Hostinger / cPanel / SES)',
    mode: 'smtp',
    defaultHost: '',
    defaultPort: 465,
    defaultSecure: true,
    secretLabel: 'SMTP Password',
    secretPlaceholder: 'Enter SMTP password',
    helpText: 'Connect any custom SMTP server (Hostinger, GoDaddy, AWS SES, Mailgun SMTP, etc.).',
  },
  resend: {
    id: 'resend',
    label: 'Resend (API)',
    mode: 'api',
    secretLabel: 'Resend API Key',
    secretPlaceholder: 're_...',
    helpText: 'Sends transactional and bulk emails via Resend REST API using a verified domain.',
  },
  sendgrid: {
    id: 'sendgrid',
    label: 'SendGrid (API)',
    mode: 'api',
    secretLabel: 'SendGrid API Key',
    secretPlaceholder: 'SG....',
    helpText: 'Sends bulk emails via SendGrid v3 Mail Send API with a verified sender.',
  },
};

export const EMAIL_PROVIDER_LIST: EmailProviderPreset[] = [
  EMAIL_PROVIDER_PRESETS.gmail,
  EMAIL_PROVIDER_PRESETS.smtp,
  EMAIL_PROVIDER_PRESETS.zoho,
  EMAIL_PROVIDER_PRESETS.outlook,
  EMAIL_PROVIDER_PRESETS.brevo,
  EMAIL_PROVIDER_PRESETS.resend,
  EMAIL_PROVIDER_PRESETS.sendgrid,
];

export interface EmailProviderConfig {
  provider: EmailProviderId;
  fromName?: string | null;
  fromEmail: string;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean;
  smtpUser?: string | null;
  secret: string;
}

export interface EmailRecipientInput {
  email: string;
  name?: string | null;
}

export interface EmailSendItemResult {
  email: string;
  success: boolean;
  messageId?: string;
  error?: string;
}

export function isValidEmailProvider(value: unknown): value is EmailProviderId {
  return typeof value === 'string' && value in EMAIL_PROVIDER_PRESETS;
}

export function maskEmailSecret(secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed) return '••••••••';
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 2)}${'•'.repeat(Math.min(10, trimmed.length - 4))}${trimmed.slice(-2)}`;
}

export function resolveSmtpOptions(config: EmailProviderConfig) {
  const preset = EMAIL_PROVIDER_PRESETS[config.provider];
  const host = (config.smtpHost || preset.defaultHost || '').trim();
  const port = Number(config.smtpPort || preset.defaultPort || 465);
  const secure =
    typeof config.smtpSecure === 'boolean'
      ? config.smtpSecure
      : (preset.defaultSecure ?? port === 465);
  const user = (config.smtpUser || config.fromEmail).trim();
  // Gmail App Passwords are often pasted with spaces like "abcd efgh ijkl mnop"
  const pass =
    config.provider === 'gmail' ? config.secret.replace(/\s+/g, '') : config.secret;

  return { host, port, secure, user, pass };
}

function formatFromHeader(fromName: string | null | undefined, fromEmail: string): string {
  const cleanName = fromName?.trim();
  return cleanName ? `"${cleanName.replace(/"/g, '')}" <${fromEmail.trim()}>` : fromEmail.trim();
}

function personalizeText(template: string, recipient: EmailRecipientInput): string {
  const displayName = recipient.name?.trim() || recipient.email.split('@')[0] || 'there';
  return template
    .replace(/\{\{\s*name\s*\}\}/gi, displayName)
    .replace(/\{\{\s*email\s*\}\}/gi, recipient.email);
}

function textToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#111827;">${escaped.replace(/\r?\n/g, '<br />')}</div>`;
}

export async function testEmailConfig(
  config: EmailProviderConfig,
): Promise<{ ok: boolean; error?: string }> {
  if (!config.fromEmail?.trim()) {
    return { ok: false, error: 'From Email is required' };
  }
  if (!config.secret?.trim()) {
    return { ok: false, error: 'App Password or API Key is required' };
  }

  const preset = EMAIL_PROVIDER_PRESETS[config.provider];
  if (preset.mode === 'smtp') {
    const smtp = resolveSmtpOptions(config);
    if (!smtp.host) {
      return { ok: false, error: 'SMTP host is required' };
    }
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
      });
      await transporter.verify();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'SMTP verification failed',
      };
    }
  }

  if (config.provider === 'resend') {
    try {
      const res = await fetch('https://api.resend.com/domains', {
        method: 'GET',
        headers: { Authorization: `Bearer ${config.secret.trim()}` },
      });
      if (!res.ok) {
        const text = await res.text();
        return { ok: false, error: `Resend API error (${res.status}): ${text}` };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Resend verification failed',
      };
    }
  }

  if (config.provider === 'sendgrid') {
    try {
      const res = await fetch('https://api.sendgrid.com/v3/user/profile', {
        method: 'GET',
        headers: { Authorization: `Bearer ${config.secret.trim()}` },
      });
      if (!res.ok) {
        const text = await res.text();
        return { ok: false, error: `SendGrid API error (${res.status}): ${text}` };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'SendGrid verification failed',
      };
    }
  }

  return { ok: false, error: 'Unsupported email provider' };
}

export async function sendBulkEmail(
  config: EmailProviderConfig,
  params: {
    recipients: EmailRecipientInput[];
    subject: string;
    body: string;
  },
): Promise<{ results: EmailSendItemResult[] }> {
  const preset = EMAIL_PROVIDER_PRESETS[config.provider];
  const fromHeader = formatFromHeader(config.fromName, config.fromEmail);
  const results: EmailSendItemResult[] = [];

  if (preset.mode === 'smtp') {
    const smtp = resolveSmtpOptions(config);
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });

    for (const recipient of params.recipients) {
      const subject = personalizeText(params.subject, recipient);
      const text = personalizeText(params.body, recipient);
      try {
        const info = await transporter.sendMail({
          from: fromHeader,
          to: recipient.name
            ? `"${recipient.name.replace(/"/g, '')}" <${recipient.email}>`
            : recipient.email,
          subject,
          text,
          html: textToHtml(text),
        });
        results.push({
          email: recipient.email,
          success: true,
          messageId: info.messageId,
        });
      } catch (err) {
        results.push({
          email: recipient.email,
          success: false,
          error: err instanceof Error ? err.message : 'SMTP send failed',
        });
      }
    }

    transporter.close();
    return { results };
  }

  if (config.provider === 'resend') {
    for (const recipient of params.recipients) {
      const subject = personalizeText(params.subject, recipient);
      const text = personalizeText(params.body, recipient);
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.secret.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromHeader,
            to: [recipient.email],
            subject,
            text,
            html: textToHtml(text),
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          id?: string;
          message?: string;
        };
        if (!res.ok) {
          results.push({
            email: recipient.email,
            success: false,
            error: payload.message || `Resend error (${res.status})`,
          });
        } else {
          results.push({
            email: recipient.email,
            success: true,
            messageId: payload.id,
          });
        }
      } catch (err) {
        results.push({
          email: recipient.email,
          success: false,
          error: err instanceof Error ? err.message : 'Resend send failed',
        });
      }
    }
    return { results };
  }

  if (config.provider === 'sendgrid') {
    for (const recipient of params.recipients) {
      const subject = personalizeText(params.subject, recipient);
      const text = personalizeText(params.body, recipient);
      try {
        const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.secret.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            personalizations: [
              {
                to: [
                  recipient.name
                    ? { email: recipient.email, name: recipient.name }
                    : { email: recipient.email },
                ],
              },
            ],
            from: config.fromName?.trim()
              ? { email: config.fromEmail.trim(), name: config.fromName.trim() }
              : { email: config.fromEmail.trim() },
            subject,
            content: [
              { type: 'text/plain', value: text },
              { type: 'text/html', value: textToHtml(text) },
            ],
          }),
        });
        if (!res.ok) {
          const textErr = await res.text();
          results.push({
            email: recipient.email,
            success: false,
            error: textErr || `SendGrid error (${res.status})`,
          });
        } else {
          results.push({
            email: recipient.email,
            success: true,
            messageId: res.headers.get('x-message-id') ?? undefined,
          });
        }
      } catch (err) {
        results.push({
          email: recipient.email,
          success: false,
          error: err instanceof Error ? err.message : 'SendGrid send failed',
        });
      }
    }
    return { results };
  }

  return { results };
}
