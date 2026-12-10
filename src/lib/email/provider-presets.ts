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
