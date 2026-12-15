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

CREATE TABLE IF NOT EXISTS ch_team (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  added_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

ALTER TABLE ch_team DROP CONSTRAINT IF EXISTS ch_team_role_check;
ALTER TABLE ch_team ADD COLUMN IF NOT EXISTS perms TEXT[] NOT NULL DEFAULT '{bookings.view}';
UPDATE ch_team SET perms = '{bookings.view,bookings.edit,phones,export,staff,services,clients}', role = 'Менеджер' WHERE role = 'manager';
UPDATE ch_team SET perms = '{bookings.view,bookings.edit,phones,clients}', role = 'Администратор' WHERE role = 'reception';
UPDATE ch_team SET perms = '{bookings.view}', role = 'Смотритель' WHERE role = 'viewer';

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

CREATE TABLE IF NOT EXISTS ch_services (
  id TEXT PRIMARY KEY,
  cat TEXT NOT NULL,
  name TEXT NOT NULL,
  descr TEXT NOT NULL DEFAULT '',
  price INT NOT NULL CHECK (price > 0 AND price <= 1000000),
  dur INT NOT NULL CHECK (dur >= 30 AND dur <= 300 AND dur % 30 = 0),
  photo TEXT,
  hit BOOLEAN NOT NULL DEFAULT false,
  is_from BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  sort INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ch_barbers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  gen TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Барбер',
  exp TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  phone TEXT,
  photo TEXT,
  cats TEXT[] NOT NULL DEFAULT '{}',
  days INT[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  active BOOLEAN NOT NULL DEFAULT true,
  sort INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ch_images (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE ch_bookings ADD COLUMN IF NOT EXISTS start_min INT;
ALTER TABLE ch_bookings ADD COLUMN IF NOT EXISTS end_min INT;
ALTER TABLE ch_bookings ADD COLUMN IF NOT EXISTS claim_hash TEXT;
ALTER TABLE ch_bookings ADD COLUMN IF NOT EXISTS moved_at TIMESTAMPTZ;
UPDATE ch_bookings SET start_min = split_part(slot, ':', 1)::int * 60 + split_part(slot, ':', 2)::int WHERE start_min IS NULL;
UPDATE ch_bookings SET end_min = start_min + duration WHERE end_min IS NULL;
ALTER TABLE ch_bookings ALTER COLUMN start_min SET NOT NULL;
ALTER TABLE ch_bookings ALTER COLUMN end_min SET NOT NULL;
CREATE INDEX IF NOT EXISTS ch_bookings_claim_idx ON ch_bookings(claim_hash) WHERE claim_hash IS NOT NULL
`;

// Дополнительная защита от наложения записей одного мастера по времени.
// Если база не разрешит расширение, сайт всё равно проверяет наложения сам
export const OPTIONAL = [
  'CREATE EXTENSION IF NOT EXISTS btree_gist',
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ch_bookings_no_overlap') THEN
      ALTER TABLE ch_bookings ADD CONSTRAINT ch_bookings_no_overlap
        EXCLUDE USING gist (master_id WITH =, day WITH =, int4range(start_min, end_min) WITH &&)
        WHERE (status IN ('new', 'confirmed'));
    END IF;
  END $$`,
];
