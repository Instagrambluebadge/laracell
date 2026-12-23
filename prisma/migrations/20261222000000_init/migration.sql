-- LARACELL Initial PostgreSQL Production Schema Migration
-- Includes strict foreign keys, CHECK constraints (no negative balances), unique constraints, and indexes.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'support_agent', 'finance_manager', 'customer');
CREATE TYPE user_status AS ENUM ('active', 'suspended', 'banned', 'pending_deletion');
CREATE TYPE transaction_type AS ENUM ('deposit', 'purchase', 'refund', 'withdrawal', 'bonus', 'adjustment');
CREATE TYPE transaction_status AS ENUM ('pending', 'completed', 'failed', 'cancelled', 'refunded');
CREATE TYPE order_status AS ENUM ('pending', 'waiting_sms', 'sms_received', 'completed', 'cancelled', 'expired', 'failed');
CREATE TYPE number_type AS ENUM ('activation', 'rental');
CREATE TYPE payment_method_type AS ENUM ('card', 'mobile_money', 'bank', 'crypto');
CREATE TYPE ticket_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE ticket_status AS ENUM ('open', 'pending', 'resolved', 'closed');
CREATE TYPE ledger_direction AS ENUM ('debit', 'credit');

CREATE TABLE role_permissions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  role user_role NOT NULL,
  permission TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (role, permission)
);

CREATE TABLE users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT NOT NULL UNIQUE,
  normalized_email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'customer',
  status user_status NOT NULL DEFAULT 'active',
  currency TEXT NOT NULL DEFAULT 'USD',
  referral_code TEXT NOT NULL UNIQUE,
  referred_by TEXT,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified_at TIMESTAMPTZ,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
  last_failed_login_at TIMESTAMPTZ,
  login_throttled_until TIMESTAMPTZ,
  requires_captcha BOOLEAN NOT NULL DEFAULT FALSE,
  deletion_requested_at TIMESTAMPTZ,
  deletion_reason TEXT,
  last_login_at TIMESTAMPTZ,
  last_login_ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_role ON users(role);

CREATE TABLE auth_sessions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token_hash TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  device_label TEXT,
  mfa_verified BOOLEAN NOT NULL DEFAULT FALSE,
  reauth_at TIMESTAMPTZ,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoked_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_auth_sessions_user_active ON auth_sessions(user_id, revoked_at);
CREATE INDEX idx_auth_sessions_expires ON auth_sessions(expires_at);

CREATE TABLE email_verification_tokens (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_email_verif_user ON email_verification_tokens(user_id);

CREATE TABLE password_reset_requests (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  normalized_email TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  user_agent TEXT,
  accepted BOOLEAN NOT NULL DEFAULT TRUE,
  blocked_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pwd_reset_req_email_time ON password_reset_requests(normalized_email, created_at DESC);
CREATE INDEX idx_pwd_reset_req_ip_time ON password_reset_requests(ip_address, created_at DESC);

CREATE TABLE password_reset_tokens (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  ip_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pwd_reset_tokens_lookup ON password_reset_tokens(user_id, used_at, expires_at);

CREATE TABLE mfa_credentials (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  secret_encrypted TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE mfa_recovery_codes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_mfa_recovery_user_used ON mfa_recovery_codes(user_id, used_at);

CREATE TABLE login_activity (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email_attempt TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  failure_reason TEXT,
  suspicious BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_login_activity_user_time ON login_activity(user_id, created_at DESC);
CREATE INDEX idx_login_activity_ip_time ON login_activity(ip_address, created_at DESC);
CREATE INDEX idx_login_activity_email_time ON login_activity(email_attempt, created_at DESC);

CREATE TABLE security_events (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  ip_address TEXT,
  summary TEXT NOT NULL,
  metadata_json JSONB,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_security_events_severity_time ON security_events(severity, created_at DESC);
CREATE INDEX idx_security_events_type_time ON security_events(event_type, created_at DESC);

CREATE TABLE blocked_ips (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ip_address TEXT NOT NULL UNIQUE,
  reason TEXT NOT NULL,
  blocked_by TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE rate_limit_buckets (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_rate_limit_reset ON rate_limit_buckets(reset_at);

CREATE TABLE wallets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  currency TEXT NOT NULL DEFAULT 'USD',
  balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  version INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE wallet_ledger_entries (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  journal_id TEXT NOT NULL,
  wallet_id TEXT REFERENCES wallets(id) ON DELETE RESTRICT,
  account_code TEXT NOT NULL,
  direction ledger_direction NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  balance_after_cents BIGINT,
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ledger_journal ON wallet_ledger_entries(journal_id);
CREATE INDEX idx_ledger_wallet_time ON wallet_ledger_entries(wallet_id, created_at DESC);
CREATE INDEX idx_ledger_ref ON wallet_ledger_entries(reference_type, reference_id);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  type transaction_type NOT NULL,
  status transaction_status NOT NULL,
  description TEXT NOT NULL,
  reference_id TEXT,
  payment_method TEXT,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_transactions_user_time ON transactions(user_id, created_at DESC);

CREATE TABLE deposits (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_method payment_method_type NOT NULL,
  provider_channel TEXT NOT NULL,
  gateway_provider TEXT NOT NULL DEFAULT 'fimipay',
  reference_number TEXT NOT NULL UNIQUE,
  external_tx_id TEXT UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  status transaction_status NOT NULL DEFAULT 'pending',
  phone_number_or_account TEXT,
  checkout_url TEXT,
  flagged_suspicious BOOLEAN NOT NULL DEFAULT FALSE,
  flag_reason TEXT,
  approved_by TEXT,
  completed_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_deposits_user_status ON deposits(user_id, status);

CREATE TABLE withdrawals (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_method payment_method_type NOT NULL,
  destination TEXT NOT NULL,
  reference_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  status transaction_status NOT NULL DEFAULT 'pending',
  requires_extra_review BOOLEAN NOT NULL DEFAULT FALSE,
  review_reason TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_withdrawals_user_status ON withdrawals(user_id, status);

CREATE TABLE payment_webhook_events (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  gateway TEXT NOT NULL,
  event_id TEXT NOT NULL,
  reference_number TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL,
  payload_hash TEXT NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (gateway, event_id)
);
CREATE INDEX idx_webhook_ref ON payment_webhook_events(reference_number);

CREATE TABLE countries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  dial_code TEXT NOT NULL,
  flag TEXT NOT NULL,
  provider_code TEXT NOT NULL,
  base_price_cents INTEGER NOT NULL CHECK (base_price_cents > 0),
  markup_percent DOUBLE PRECISION NOT NULL CHECK (markup_percent >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  available_count INTEGER NOT NULL DEFAULT 0 CHECK (available_count >= 0)
);

CREATE TABLE services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  icon_key TEXT NOT NULL,
  base_price_cents INTEGER NOT NULL CHECK (base_price_cents > 0),
  markup_percent DOUBLE PRECISION NOT NULL CHECK (markup_percent >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  popular BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE sms_providers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL UNIQUE,
  api_url TEXT NOT NULL,
  protocol TEXT NOT NULL DEFAULT 'rest_bearer',
  status TEXT NOT NULL DEFAULT 'inactive',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_sandbox BOOLEAN NOT NULL DEFAULT FALSE,
  priority INTEGER NOT NULL DEFAULT 1,
  timeout_ms INTEGER NOT NULL DEFAULT 8000,
  max_retries INTEGER NOT NULL DEFAULT 2,
  ping_ms INTEGER NOT NULL DEFAULT 0,
  success_rate DOUBLE PRECISION NOT NULL DEFAULT 100,
  supported_countries_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE provider_credentials (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  provider_id TEXT NOT NULL UNIQUE REFERENCES sms_providers(id) ON DELETE CASCADE,
  api_key_encrypted TEXT NOT NULL,
  api_secret_encrypted TEXT,
  key_version INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sms_orders (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  service_id TEXT NOT NULL REFERENCES services(id),
  country_id TEXT NOT NULL REFERENCES countries(id),
  provider_id TEXT REFERENCES sms_providers(id) ON DELETE SET NULL,
  provider_order_id TEXT,
  phone_number TEXT NOT NULL,
  price_cents BIGINT NOT NULL CHECK (price_cents > 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  number_type number_type NOT NULL DEFAULT 'activation',
  status order_status NOT NULL DEFAULT 'waiting_sms',
  idempotency_key TEXT NOT NULL UNIQUE,
  sms_code TEXT,
  full_sms_message TEXT,
  rental_duration_hours INTEGER,
  can_cancel_until TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sms_orders_user_status ON sms_orders(user_id, status);
CREATE INDEX idx_sms_orders_expires ON sms_orders(expires_at);

CREATE TABLE sms_messages (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id TEXT NOT NULL REFERENCES sms_orders(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  code TEXT NOT NULL,
  full_message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sms_messages_user_time ON sms_messages(user_id, received_at DESC);
CREATE INDEX idx_sms_messages_order ON sms_messages(order_id);

CREATE TABLE api_keys (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  prefix TEXT NOT NULL,
  masked_key TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_api_keys_user_status ON api_keys(user_id, status);

CREATE TABLE support_tickets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  priority ticket_priority NOT NULL DEFAULT 'medium',
  status ticket_status NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_support_tickets_user_status ON support_tickets(user_id, status);

CREATE TABLE ticket_replies (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ticket_replies_ticket ON ticket_replies(ticket_id);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  action_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_read ON notifications(user_id, is_read);

CREATE TABLE referral_records (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  referrer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referee_user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  commission_rate_pct DOUBLE PRECISION NOT NULL CHECK (commission_rate_pct >= 0 AND commission_rate_pct <= 50),
  total_bonus_cents BIGINT NOT NULL DEFAULT 0 CHECK (total_bonus_cents >= 0),
  flagged_suspicious BOOLEAN NOT NULL DEFAULT FALSE,
  flag_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_referral_referrer ON referral_records(referrer_user_id);

CREATE TABLE admin_audit_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  admin_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  admin_role user_role NOT NULL,
  action TEXT NOT NULL,
  target_user_id TEXT,
  target_user_email TEXT,
  old_value TEXT,
  new_value TEXT,
  reason TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_admin_time ON admin_audit_logs(admin_id, created_at DESC);
CREATE INDEX idx_audit_logs_action_time ON admin_audit_logs(action, created_at DESC);

-- Prevent accidental modification/deletion of immutable financial & audit records by app role
CREATE OR REPLACE FUNCTION prevent_immutable_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only and cannot be modified or deleted', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_immutable_ledger
  BEFORE UPDATE OR DELETE ON wallet_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_mutation();

CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_mutation();

CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
