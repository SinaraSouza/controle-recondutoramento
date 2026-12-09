-- Controle de Recondutoramento
-- Initial schema. Apply once to the Neon production branch.
-- This migration intentionally does not create public CRUD endpoints.

CREATE TABLE IF NOT EXISTS app_users (
  auth_user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'viewer'
    CHECK (role IN ('admin', 'editor', 'viewer')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  origin TEXT NOT NULL,
  project_no TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'Planejado'
    CHECK (status IN ('Planejado', 'Em andamento', 'Concluído')),
  completion_date DATE,
  pi TEXT,
  km NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (km >= 0),
  se TEXT,
  "set" TEXT,
  circuit TEXT,
  material NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (material >= 0),
  service NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (service >= 0),
  uc_total INTEGER NOT NULL DEFAULT 0 CHECK (uc_total >= 0),
  generator TEXT NOT NULL DEFAULT 'Não' CHECK (generator IN ('Sim', 'Não')),
  gen_uc INTEGER NOT NULL DEFAULT 0 CHECK (gen_uc >= 0),
  gen_hours NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (gen_hours >= 0),
  bigjumper TEXT NOT NULL DEFAULT 'Não' CHECK (bigjumper IN ('Sim', 'Não')),
  big_uc INTEGER NOT NULL DEFAULT 0 CHECK (big_uc >= 0),
  big_hours NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (big_hours >= 0),
  gains TEXT,
  created_by TEXT REFERENCES app_users(auth_user_id),
  updated_by TEXT REFERENCES app_users(auth_user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (status <> 'Concluído' OR completion_date IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS projects_completion_date_idx
  ON projects (completion_date);
CREATE INDEX IF NOT EXISTS projects_status_idx
  ON projects (status);
CREATE INDEX IF NOT EXISTS projects_origin_idx
  ON projects (origin);
CREATE INDEX IF NOT EXISTS projects_se_circuit_idx
  ON projects (se, circuit);

CREATE TABLE IF NOT EXISTS annual_goals (
  year INTEGER PRIMARY KEY CHECK (year BETWEEN 2000 AND 2100),
  target_km NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (target_km >= 0),
  updated_by TEXT REFERENCES app_users(auth_user_id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monthly_goals (
  year INTEGER NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  target_km NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (target_km >= 0),
  goal_mode TEXT NOT NULL DEFAULT 'individual'
    CHECK (goal_mode IN ('individual', 'fixed')),
  updated_by TEXT REFERENCES app_users(auth_user_id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (year, month)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_auth_user_id TEXT REFERENCES app_users(auth_user_id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_log_created_at_idx
  ON audit_log (created_at DESC);
