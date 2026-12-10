import { describe, expect, it } from 'vitest';
import {
  EMAIL_PROVIDER_PRESETS,
  isValidEmailProvider,
  maskEmailSecret,
  resolveSmtpOptions,
} from './providers';

describe('email providers', () => {
  it('validates supported provider ids', () => {
    expect(isValidEmailProvider('gmail')).toBe(true);
    expect(isValidEmailProvider('smtp')).toBe(true);
    expect(isValidEmailProvider('resend')).toBe(true);
    expect(isValidEmailProvider('sendgrid')).toBe(true);
    expect(isValidEmailProvider('unknown')).toBe(false);
  });

  it('masks secrets safely', () => {
    expect(maskEmailSecret('')).toBe('••••••••');
    expect(maskEmailSecret('abc')).toBe('••••••');
    expect(maskEmailSecret('re_1234567890abcdef')).toBe('re••••••••••ef');
  });

  it('resolves Gmail SMTP options and strips spaces from App Password', () => {
    const resolved = resolveSmtpOptions({
      provider: 'gmail',
      fromEmail: 'hello@saampark.com',
      secret: 'abcd efgh ijkl mnop',
    });

    expect(resolved.host).toBe(EMAIL_PROVIDER_PRESETS.gmail.defaultHost);
    expect(resolved.port).toBe(465);
    expect(resolved.secure).toBe(true);
    expect(resolved.user).toBe('hello@saampark.com');
    expect(resolved.pass).toBe('abcdefghijklmnop');
  });

  it('resolves custom SMTP options with overrides', () => {
    const resolved = resolveSmtpOptions({
      provider: 'smtp',
      fromEmail: 'info@company.com',
      smtpHost: 'smtp.hostinger.com',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: 'mailer@company.com',
      secret: 's3cr3t',
    });

    expect(resolved).toEqual({
      host: 'smtp.hostinger.com',
      port: 587,
      secure: false,
      user: 'mailer@company.com',
      pass: 's3cr3t',
    });
  });
});
