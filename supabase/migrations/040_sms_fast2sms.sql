-- ============================================================
-- 040_sms_fast2sms.sql — SMS module + Fast2SMS integration
--
-- Tables:
--   - sms_config: per-account Fast2SMS API credentials (encrypted)
--   - sms_campaigns: SMS broadcast history and aggregate counts
--   - sms_recipients: per-recipient delivery log for each campaign
--
-- Idempotent — safe to run multiple times.
-- ============================================================

CREATE TABLE IF NOT EXISTS sms_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'fast2sms',
  api_key TEXT NOT NULL,
  default_route TEXT NOT NULL DEFAULT 'q',
  sender_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sms_config_account_id_key UNIQUE (account_id)
);

CREATE INDEX IF NOT EXISTS idx_sms_config_account ON sms_config(account_id);

ALTER TABLE sms_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sms_config_select ON sms_config;
DROP POLICY IF EXISTS sms_config_insert ON sms_config;
DROP POLICY IF EXISTS sms_config_update ON sms_config;
DROP POLICY IF EXISTS sms_config_delete ON sms_config;

CREATE POLICY sms_config_select ON sms_config
  FOR SELECT USING (is_account_member(account_id));
CREATE POLICY sms_config_insert ON sms_config
  FOR INSERT WITH CHECK (is_account_member(account_id, 'admin'));
CREATE POLICY sms_config_update ON sms_config
  FOR UPDATE USING (is_account_member(account_id, 'admin'));
CREATE POLICY sms_config_delete ON sms_config
  FOR DELETE USING (is_account_member(account_id, 'admin'));

-- ---- sms_campaigns -----------------------------------------
CREATE TABLE IF NOT EXISTS sms_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  route TEXT NOT NULL DEFAULT 'q',
  audience_type TEXT NOT NULL DEFAULT 'tags',
  tag_ids UUID[] NOT NULL DEFAULT '{}',
  total_recipients INT NOT NULL DEFAULT 0,
  sent_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  fast2sms_request_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sms_campaigns_account ON sms_campaigns(account_id, created_at DESC);

ALTER TABLE sms_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sms_campaigns_select ON sms_campaigns;
DROP POLICY IF EXISTS sms_campaigns_insert ON sms_campaigns;
DROP POLICY IF EXISTS sms_campaigns_update ON sms_campaigns;
DROP POLICY IF EXISTS sms_campaigns_delete ON sms_campaigns;

CREATE POLICY sms_campaigns_select ON sms_campaigns
  FOR SELECT USING (is_account_member(account_id));
CREATE POLICY sms_campaigns_insert ON sms_campaigns
  FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY sms_campaigns_update ON sms_campaigns
  FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY sms_campaigns_delete ON sms_campaigns
  FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- sms_recipients ----------------------------------------
CREATE TABLE IF NOT EXISTS sms_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES sms_campaigns(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  contact_name TEXT,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sms_recipients_campaign ON sms_recipients(campaign_id);

ALTER TABLE sms_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sms_recipients_select ON sms_recipients;
DROP POLICY IF EXISTS sms_recipients_insert ON sms_recipients;
DROP POLICY IF EXISTS sms_recipients_update ON sms_recipients;
DROP POLICY IF EXISTS sms_recipients_delete ON sms_recipients;

CREATE POLICY sms_recipients_select ON sms_recipients
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM sms_campaigns c
      WHERE c.id = sms_recipients.campaign_id
        AND is_account_member(c.account_id)
    )
  );
CREATE POLICY sms_recipients_insert ON sms_recipients
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM sms_campaigns c
      WHERE c.id = sms_recipients.campaign_id
        AND is_account_member(c.account_id, 'agent')
    )
  );
CREATE POLICY sms_recipients_update ON sms_recipients
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM sms_campaigns c
      WHERE c.id = sms_recipients.campaign_id
        AND is_account_member(c.account_id, 'agent')
    )
  );
CREATE POLICY sms_recipients_delete ON sms_recipients
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM sms_campaigns c
      WHERE c.id = sms_recipients.campaign_id
        AND is_account_member(c.account_id, 'agent')
    )
  );
