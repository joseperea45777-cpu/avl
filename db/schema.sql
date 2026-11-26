-- ============================================================================
-- TuMarca Pasarela de Pagos (work/) — Esquema PostgreSQL Endurecido (Neon)
-- ============================================================================

CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Usuarios administradores del panel (con protección contra fuerza bruta)
CREATE TABLE IF NOT EXISTS admin_users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'SUPERADMIN'
    CHECK (role IN ('SUPERADMIN', 'OPERATOR', 'VIEWER')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  password_changed_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

DROP TRIGGER IF EXISTS trg_admin_users_updated_at ON admin_users;
CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON admin_users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

-- 2. Sesiones del panel administrador (token SHA-256 + CSRF por usuario + idle timeout)
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  session_id TEXT UNIQUE,
  admin_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL DEFAULT '',
  ip_address TEXT,
  user_agent TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE admin_sessions
  ADD COLUMN IF NOT EXISTS session_id TEXT,
  ADD COLUMN IF NOT EXISTS csrf_token TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_sessions_session_id
  ON admin_sessions(session_id) WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id
  ON admin_sessions(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at
  ON admin_sessions(expires_at);

-- 3. Configuración dinámica de medios de pago (Bre-B, Tarjetas, PSE)
CREATE TABLE IF NOT EXISTS payment_methods_config (
  method_code TEXT PRIMARY KEY
    CHECK (method_code IN ('breb', 'tarjetas', 'pse')),
  display_name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  min_amount BIGINT NOT NULL DEFAULT 1000 CHECK (min_amount >= 0),
  max_amount BIGINT NOT NULL DEFAULT 50000000 CHECK (max_amount > 0),
  fee_percent NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (fee_percent >= 0),
  fee_fixed BIGINT NOT NULL DEFAULT 0 CHECK (fee_fixed >= 0),
  breb_merchant_key TEXT,
  breb_recipient_name TEXT,
  breb_qr_image TEXT,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE payment_methods_config
  ADD COLUMN IF NOT EXISTS breb_recipient_name TEXT,
  ADD COLUMN IF NOT EXISTS breb_qr_image TEXT;

DROP TRIGGER IF EXISTS trg_payment_methods_config_updated_at ON payment_methods_config;
CREATE TRIGGER trg_payment_methods_config_updated_at
  BEFORE UPDATE ON payment_methods_config
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

-- 4. Sesiones de checkout y transacciones procesadas (con idempotencia y claim token)
CREATE TABLE IF NOT EXISTS checkout_sessions (
  session_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'CREATED'
    CHECK (status IN ('CREATED', 'PROCESSING', 'PENDING_CONFIRMATION', 'APPROVED', 'DECLINED', 'EXPIRED', 'CANCELLED', 'REFUNDED')),
  source TEXT NOT NULL DEFAULT 'merchant'
    CHECK (source IN ('merchant', 'sandbox')),
  merchant_order_id TEXT NOT NULL,
  idempotency_key TEXT UNIQUE,
  claim_token_hash TEXT,
  claimed_at TIMESTAMPTZ,
  payment_attempts INTEGER NOT NULL DEFAULT 0,
  convenio_id TEXT NOT NULL,
  convenio_name TEXT NOT NULL,
  reference TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'COP',
  method TEXT NOT NULL REFERENCES payment_methods_config(method_code),
  detail_note TEXT,
  payer_email TEXT,
  extra_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  return_url TEXT NOT NULL,
  cancel_url TEXT NOT NULL,
  webhook_url TEXT,
  transaction_id TEXT,
  cus TEXT,
  auth_code TEXT,
  method_label TEXT,
  method_summary TEXT,
  decline_reason TEXT,
  result_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  processed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE checkout_sessions
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS claim_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_attempts INTEGER NOT NULL DEFAULT 0;

ALTER TABLE checkout_sessions
  DROP CONSTRAINT IF EXISTS checkout_sessions_status_check;
ALTER TABLE checkout_sessions
  ADD CONSTRAINT checkout_sessions_status_check
  CHECK (status IN ('CREATED', 'PROCESSING', 'PENDING_CONFIRMATION', 'APPROVED', 'DECLINED', 'EXPIRED', 'CANCELLED', 'REFUNDED'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_checkout_sessions_idempotency
  ON checkout_sessions(idempotency_key) WHERE idempotency_key IS NOT NULL;

DROP TRIGGER IF EXISTS trg_checkout_sessions_updated_at ON checkout_sessions;
CREATE TRIGGER trg_checkout_sessions_updated_at
  BEFORE UPDATE ON checkout_sessions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_status
  ON checkout_sessions(status);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_method
  ON checkout_sessions(method);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_created_at
  ON checkout_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_merchant_order
  ON checkout_sessions(merchant_order_id);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_cus
  ON checkout_sessions(cus) WHERE cus IS NOT NULL;

-- 5. Tokens de acceso por usuario para el Checkout (cookie HttpOnly + CSRF + User-Agent binding)
CREATE TABLE IF NOT EXISTS checkout_access_tokens (
  session_id TEXT PRIMARY KEY REFERENCES checkout_sessions(session_id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  bound_user_agent_hash TEXT NOT NULL,
  bound_ip TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checkout_access_tokens_expires
  ON checkout_access_tokens(expires_at);

-- 6. Nonces usados para prevenir ataques de repetición (Anti-Replay HMAC)
CREATE TABLE IF NOT EXISTS used_nonces (
  nonce TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_used_nonces_expires
  ON used_nonces(expires_at);

-- 7. Rate Limiting persistente por IP / recurso
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  hit_count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  blocked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start
  ON rate_limits(window_start);

-- 8. Bitácora de eventos de seguridad (SIEM / Auditoría defensiva)
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'INFO'
    CHECK (severity IN ('INFO', 'WARN', 'HIGH', 'CRITICAL')),
  actor TEXT NOT NULL DEFAULT 'anonymous',
  ip_address TEXT,
  user_agent TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_created_at
  ON security_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_severity
  ON security_audit_logs(severity, created_at DESC);

-- 9. Bitácora / auditoría de eventos por transacción
CREATE TABLE IF NOT EXISTS transaction_events (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES checkout_sessions(session_id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'system',
  message TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transaction_events_session_id
  ON transaction_events(session_id, created_at DESC);

-- 10. Registro de entregas de webhooks al comercio
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES checkout_sessions(session_id) ON DELETE CASCADE,
  target_url TEXT NOT NULL,
  event_name TEXT NOT NULL,
  http_status INTEGER,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  response_body TEXT,
  error_message TEXT,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_session_id
  ON webhook_deliveries(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_created_at
  ON webhook_deliveries(created_at DESC);

-- 11. Configuración general de la pasarela
CREATE TABLE IF NOT EXISTS gateway_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_gateway_settings_updated_at ON gateway_settings;
CREATE TRIGGER trg_gateway_settings_updated_at
  BEFORE UPDATE ON gateway_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

-- 12. IPs bloqueadas (automáticas por Geo/Bot/Escáner o manuales desde /admin)
CREATE TABLE IF NOT EXISTS blocked_ips (
  ip_address TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'auto_bot'
    CHECK (source IN ('auto_geo', 'auto_bot', 'auto_scanner', 'admin_manual')),
  country_code TEXT,
  hit_count INTEGER NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_blocked_ips_updated_at ON blocked_ips;
CREATE TRIGGER trg_blocked_ips_updated_at
  BEFORE UPDATE ON blocked_ips
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

CREATE INDEX IF NOT EXISTS idx_blocked_ips_expires_at
  ON blocked_ips(expires_at);

-- 13. Dispositivos bloqueados (cookie HttpOnly device token + browser fingerprint hash)
CREATE TABLE IF NOT EXISTS blocked_devices (
  device_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'fingerprint'
    CHECK (kind IN ('cookie_device', 'fingerprint')),
  reason TEXT NOT NULL,
  last_ip TEXT,
  user_agent TEXT,
  hit_count INTEGER NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_blocked_devices_updated_at ON blocked_devices;
CREATE TRIGGER trg_blocked_devices_updated_at
  BEFORE UPDATE ON blocked_devices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

CREATE INDEX IF NOT EXISTS idx_blocked_devices_expires_at
  ON blocked_devices(expires_at);

-- 14. Base propia de BINs de tarjetas (Colombia pre-cargada + auto-aprendizaje externo)
CREATE TABLE IF NOT EXISTS card_bins (
  bin TEXT PRIMARY KEY CHECK (bin ~ '^[0-9]{6,8}$'),
  brand TEXT NOT NULL DEFAULT 'UNKNOWN',
  card_type TEXT CHECK (card_type IN ('DEBIT', 'CREDIT', 'PREPAID')),
  category TEXT,
  issuer TEXT,
  country_code TEXT,
  source TEXT NOT NULL DEFAULT 'local_seed'
    CHECK (source IN ('local_seed', 'external_learned', 'admin_manual')),
  hit_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_card_bins_updated_at ON card_bins;
CREATE TRIGGER trg_card_bins_updated_at
  BEFORE UPDATE ON card_bins
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

CREATE INDEX IF NOT EXISTS idx_card_bins_country_type
  ON card_bins(country_code, card_type);

-- 15. Presencia en tiempo real de usuarios (Portal Aval + Checkout Pasarela)
CREATE TABLE IF NOT EXISTS live_visitors (
  visitor_id TEXT PRIMARY KEY,
  app_surface TEXT NOT NULL DEFAULT 'checkout'
    CHECK (app_surface IN ('portal', 'checkout')),
  current_path TEXT NOT NULL DEFAULT '/',
  session_id TEXT REFERENCES checkout_sessions(session_id) ON DELETE SET NULL,
  ip_address TEXT,
  user_agent TEXT,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  disconnected_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_live_visitors_last_seen
  ON live_visitors(last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_live_visitors_session_id
  ON live_visitors(session_id) WHERE session_id IS NOT NULL;

-- ============================================================================
-- Seed inicial idempotente
-- ============================================================================
INSERT INTO payment_methods_config (
  method_code, display_name, subtitle, is_enabled, min_amount, max_amount,
  fee_percent, fee_fixed, breb_merchant_key, settings
) VALUES
  (
    'breb',
    'Bre-B',
    'Pago inmediato',
    TRUE,
    1000,
    20000000,
    0.00,
    0,
    '@tumarca.pagos',
    '{"qrTtlSeconds": 300, "allowKeyPayment": true, "allowQrPayment": true}'::jsonb
  ),
  (
    'tarjetas',
    'Mastercard / VISA',
    'Tarjetas de crédito y débito',
    TRUE,
    1000,
    50000000,
    2.65,
    900,
    NULL,
    '{"maxInstallments": 36, "require3ds": true}'::jsonb
  ),
  (
    'pse',
    'PSE',
    'Débito bancario ACH Colombia',
    TRUE,
    1000,
    80000000,
    0.00,
    1200,
    NULL,
    '{"allowNatural": true, "allowJuridica": true}'::jsonb
  )
ON CONFLICT (method_code) DO NOTHING;

INSERT INTO gateway_settings (setting_key, setting_value, description) VALUES
  ('session_ttl_minutes', '15'::jsonb, 'Tiempo de vigencia de cada sesión de checkout en minutos'),
  ('gateway_brand_name', '"TuMarca Pasarela"'::jsonb, 'Nombre comercial mostrado en el checkout'),
  ('maintenance_mode', 'false'::jsonb, 'Pausa la creación de nuevas sesiones cuando está activo')
ON CONFLICT (setting_key) DO NOTHING;
