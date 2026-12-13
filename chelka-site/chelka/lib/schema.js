// Таблицы базы. Сайт создаёт их сам при первом запросе, если их ещё нет
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS ch_users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  phone TEXT,
  google_sub TEXT UNIQUE,
  avatar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

ALTER TABLE ch_users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE ch_users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS ch_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES ch_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  admin_verified_until TIMESTAMPTZ,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS ch_sessions_user_idx ON ch_sessions(user_id);

CREATE TABLE IF NOT EXISTS ch_email_codes (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  name TEXT,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ch_email_codes_lookup_idx ON ch_email_codes(email, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS ch_bookings (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES ch_users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  services TEXT[] NOT NULL,
  total INT NOT NULL,
  duration INT NOT NULL,
  master_id TEXT NOT NULL,
  day DATE NOT NULL,
  slot TEXT NOT NULL,
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'confirmed', 'done', 'cancelled', 'no_show')),
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ch_bookings_slot_uniq ON ch_bookings(master_id, day, slot) WHERE status IN ('new', 'confirmed');
CREATE INDEX IF NOT EXISTS ch_bookings_day_idx ON ch_bookings(day);
CREATE INDEX IF NOT EXISTS ch_bookings_user_idx ON ch_bookings(user_id);

CREATE TABLE IF NOT EXISTS ch_admin_sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  ip TEXT,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS ch_rate_limits (
  key TEXT PRIMARY KEY,
  count INT NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS ch_audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT,
  action TEXT NOT NULL,
  meta JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ch_audit_created_idx ON ch_audit_log(created_at DESC);
`;
