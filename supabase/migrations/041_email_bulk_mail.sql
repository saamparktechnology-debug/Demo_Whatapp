-- ============================================================
-- 041_email_bulk_mail.sql — Bulk Email module
-- (Gmail App Password, Custom SMTP, Resend, SendGrid, Mailgun)
-- ============================================================

CREATE TABLE IF NOT EXISTS email_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'gmail',
  from_name TEXT,
  from_email TEXT NOT NULL,
  smtp_host TEXT,
  smtp_port INT,
  smtp_secure BOOLEAN NOT NULL DEFAULT true,
  smtp_user TEXT,
  encrypted_secret TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT email_config_account_id_key UNIQUE (account_id)
);

CREATE INDEX IF NOT EXISTS idx_email_config_account ON email_config(account_id);

ALTER TABLE email_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_config_select ON email_config;
DROP POLICY IF EXISTS email_config_insert ON email_config;
DROP POLICY IF EXISTS email_config_update ON email_config;
DROP POLICY IF EXISTS email_config_delete ON email_config;

CREATE POLICY email_config_select ON email_config
  FOR SELECT USING (is_account_member(account_id));
CREATE POLICY email_config_insert ON email_config
  FOR INSERT WITH CHECK (is_account_member(account_id, 'admin'));
CREATE POLICY email_config_update ON email_config
  FOR UPDATE USING (is_account_member(account_id, 'admin'));
CREATE POLICY email_config_delete ON email_config
  FOR DELETE USING (is_account_member(account_id, 'admin'));

-- ---- email_campaigns ---------------------------------------
CREATE TABLE IF NOT EXISTS email_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'gmail',
  audience_type TEXT NOT NULL DEFAULT 'tags',
  tag_ids UUID[] NOT NULL DEFAULT '{}',
  total_recipients INT NOT NULL DEFAULT 0,
  sent_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_email_campaigns_account ON email_campaigns(account_id, created_at DESC);

ALTER TABLE email_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_campaigns_select ON email_campaigns;
DROP POLICY IF EXISTS email_campaigns_insert ON email_campaigns;
DROP POLICY IF EXISTS email_campaigns_update ON email_campaigns;
DROP POLICY IF EXISTS email_campaigns_delete ON email_campaigns;

CREATE POLICY email_campaigns_select ON email_campaigns
  FOR SELECT USING (is_account_member(account_id));
CREATE POLICY email_campaigns_insert ON email_campaigns
  FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY email_campaigns_update ON email_campaigns
  FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY email_campaigns_delete ON email_campaigns
  FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- email_recipients --------------------------------------
CREATE TABLE IF NOT EXISTS email_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  contact_name TEXT,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_email_recipients_campaign ON email_recipients(campaign_id);

ALTER TABLE email_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_recipients_select ON email_recipients;
DROP POLICY IF EXISTS email_recipients_insert ON email_recipients;
DROP POLICY IF EXISTS email_recipients_update ON email_recipients;
DROP POLICY IF EXISTS email_recipients_delete ON email_recipients;

CREATE POLICY email_recipients_select ON email_recipients
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM email_campaigns c
      WHERE c.id = email_recipients.campaign_id
        AND is_account_member(c.account_id)
    )
  );
CREATE POLICY email_recipients_insert ON email_recipients
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM email_campaigns c
      WHERE c.id = email_recipients.campaign_id
        AND is_account_member(c.account_id, 'agent')
    )
  );
CREATE POLICY email_recipients_update ON email_recipients
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM email_campaigns c
      WHERE c.id = email_recipients.campaign_id
        AND is_account_member(c.account_id, 'agent')
    )
  );
CREATE POLICY email_recipients_delete ON email_recipients
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM email_campaigns c
      WHERE c.id = email_recipients.campaign_id
        AND is_account_member(c.account_id, 'agent')
    )
  );
