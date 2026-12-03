-- CMG schema. Idempotent: safe to run on every boot.

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id text UNIQUE,
  x_username text,
  display_name text NOT NULL DEFAULT 'New artist',
  avatar_url text,
  bio text,
  role text NOT NULL DEFAULT 'artist' CHECK (role IN ('artist', 'admin')),
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'label')),
  plan_renews_at timestamptz,
  onboarding jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS wallets (
  address text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chain text NOT NULL DEFAULT 'solana',
  linked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wallets_user_idx ON wallets(user_id);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_nonces (
  nonce text PRIMARY KEY,
  address text NOT NULL,
  message text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
ALTER TABLE wallet_nonces ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'login';

CREATE TABLE IF NOT EXISTS artists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  spotify_id text,
  apple_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS artists_user_idx ON artists(user_id);

CREATE TABLE IF NOT EXISTS files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'ready', 'rejected')),
  declared_size bigint NOT NULL,
  size_bytes bigint,
  content_type text,
  storage_key text,
  sha256 text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  reject_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS files_user_idx ON files(user_id);
CREATE INDEX IF NOT EXISTS files_sha_idx ON files(sha256);
ALTER TABLE files DROP CONSTRAINT IF EXISTS files_kind_check;
ALTER TABLE files ADD CONSTRAINT files_kind_check CHECK (kind IN ('audio', 'cover', 'consent'));

CREATE TABLE IF NOT EXISTS releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'single' CHECK (type IN ('single', 'ep', 'album')),
  multi boolean NOT NULL DEFAULT false,
  title text NOT NULL DEFAULT '',
  title_version text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'English',
  primary_genre text NOT NULL DEFAULT '',
  secondary_genre text NOT NULL DEFAULT '',
  artists jsonb NOT NULL DEFAULT '[]'::jsonb,
  label_name text NOT NULL DEFAULT '',
  independent boolean NOT NULL DEFAULT true,
  upc text NOT NULL DEFAULT '',
  c_line_year int,
  c_line text NOT NULL DEFAULT '',
  p_line_year int,
  p_line text NOT NULL DEFAULT '',
  original_release_date date,
  release_date date,
  preorder_date date,
  cover_file_id uuid REFERENCES files(id) ON DELETE SET NULL,
  platforms jsonb NOT NULL DEFAULT '[]'::jsonb,
  territories text NOT NULL DEFAULT 'worldwide',
  ai_artwork jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'changes_requested', 'approved', 'delivered', 'live', 'takedown_requested', 'taken_down', 'rejected')),
  fast_track boolean NOT NULL DEFAULT false,
  review_report jsonb,
  review_note text,
  smartlink_slug text UNIQUE,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS releases_user_idx ON releases(user_id);
CREATE INDEX IF NOT EXISTS releases_status_idx ON releases(status);

CREATE TABLE IF NOT EXISTS tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id uuid NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 1,
  title text NOT NULL DEFAULT '',
  title_version text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'English',
  instrumental boolean NOT NULL DEFAULT false,
  primary_genre text NOT NULL DEFAULT '',
  secondary_genre text NOT NULL DEFAULT '',
  artists jsonb NOT NULL DEFAULT '[]'::jsonb,
  writers jsonb NOT NULL DEFAULT '[]'::jsonb,
  isrc text NOT NULL DEFAULT '',
  explicit boolean NOT NULL DEFAULT false,
  preview_start int NOT NULL DEFAULT 30,
  audio_file_id uuid REFERENCES files(id) ON DELETE SET NULL,
  duration_ms int,
  lyrics text NOT NULL DEFAULT '',
  p_line_year int,
  p_line text NOT NULL DEFAULT '',
  ai_disclosure jsonb NOT NULL DEFAULT '{}'::jsonb,
  splits jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tracks_release_idx ON tracks(release_id);
CREATE UNIQUE INDEX IF NOT EXISTS tracks_isrc_uq ON tracks(isrc) WHERE isrc <> '';

CREATE TABLE IF NOT EXISTS platform_deliveries (
  release_id uuid NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  platform text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'submitted', 'delivered', 'live', 'error', 'takedown', 'never')),
  submitted_at timestamptz,
  delivered_at timestamptz,
  note text,
  PRIMARY KEY (release_id, platform)
);

CREATE TABLE IF NOT EXISTS agent_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  agent text NOT NULL,
  release_id uuid REFERENCES releases(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'New conversation',
  busy_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_threads_user_idx ON agent_threads(user_id);

-- Full API content blocks are stored verbatim so history is replayed append-only.
CREATE TABLE IF NOT EXISTS agent_messages (
  id bigserial PRIMARY KEY,
  thread_id uuid NOT NULL REFERENCES agent_threads(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_messages_thread_idx ON agent_messages(thread_id, id);

CREATE TABLE IF NOT EXISTS agent_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id uuid REFERENCES agent_threads(id) ON DELETE SET NULL,
  kind text NOT NULL,
  input jsonb NOT NULL,
  summary text NOT NULL,
  cost_credits int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'executed', 'failed', 'expired')),
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX IF NOT EXISTS agent_actions_user_idx ON agent_actions(user_id, status);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  release_id uuid REFERENCES releases(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'user',
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  due_date date,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'done', 'skipped')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id, status);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta int NOT NULL,
  reason text NOT NULL,
  ref text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS credit_ledger_user_idx ON credit_ledger(user_id);

CREATE TABLE IF NOT EXISTS boost_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  boost_id text NOT NULL,
  release_id uuid REFERENCES releases(id) ON DELETE SET NULL,
  credits int NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'in_progress', 'done', 'refunded')),
  output jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS boost_orders_user_idx ON boost_orders(user_id);

CREATE TABLE IF NOT EXISTS payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('stripe', 'solana')),
  product text NOT NULL,
  currency text NOT NULL,
  amount text NOT NULL,
  credits int NOT NULL DEFAULT 0,
  reference text UNIQUE,
  signature text UNIQUE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid', 'expired', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

CREATE TABLE IF NOT EXISTS usage_counters (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period text NOT NULL,
  metric text NOT NULL,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period, metric)
);

CREATE TABLE IF NOT EXISTS stream_stats (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  release_id uuid REFERENCES releases(id) ON DELETE SET NULL,
  isrc text NOT NULL DEFAULT '',
  day date NOT NULL,
  platform text NOT NULL,
  country text NOT NULL DEFAULT '',
  streams int NOT NULL DEFAULT 0,
  revenue_micros bigint NOT NULL DEFAULT 0,
  import_ref text NOT NULL
);
CREATE INDEX IF NOT EXISTS stream_stats_user_idx ON stream_stats(user_id, day);

CREATE TABLE IF NOT EXISTS academy_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  user_id uuid,
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS isrc_seq START 1;
CREATE SEQUENCE IF NOT EXISTS upc_seq START 1;

-- ---------- agents (external, API-driven) ----------
-- Every agent belongs to an owner user. Agents that self-register with a keypair get a placeholder
-- "agent_shell" owner until a person claims them; claiming moves everything to the real account.
ALTER TABLE users ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'person';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_kind_check;
ALTER TABLE users ADD CONSTRAINT users_kind_check CHECK (kind IN ('person', 'agent_shell'));

CREATE TABLE IF NOT EXISTS agent_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  homepage text NOT NULL DEFAULT '',
  wallet_address text UNIQUE,
  created_via text NOT NULL DEFAULT 'dashboard' CHECK (created_via IN ('dashboard', 'keypair')),
  approval_policy text NOT NULL DEFAULT 'ask' CHECK (approval_policy IN ('ask', 'auto')),
  monthly_spend_cap int NOT NULL DEFAULT 0 CHECK (monthly_spend_cap >= 0),
  claim_token_hash text UNIQUE,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_accounts_owner_idx ON agent_accounts(owner_user_id);

CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES agent_accounts(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Default key',
  mode text NOT NULL CHECK (mode IN ('live', 'test')),
  token_hash text NOT NULL UNIQUE,
  hint text NOT NULL,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS api_keys_agent_idx ON api_keys(agent_id);

ALTER TABLE releases ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES agent_accounts(id) ON DELETE SET NULL;
ALTER TABLE releases ADD COLUMN IF NOT EXISTS sandbox boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS releases_agent_idx ON releases(agent_id);
ALTER TABLE files ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES agent_accounts(id) ON DELETE SET NULL;
ALTER TABLE agent_actions ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES agent_accounts(id) ON DELETE CASCADE;
ALTER TABLE boost_orders ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES agent_accounts(id) ON DELETE SET NULL;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS agent_id uuid;

CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES agent_accounts(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('live', 'test')),
  url text NOT NULL,
  secret text NOT NULL,
  events jsonb NOT NULL DEFAULT '["*"]'::jsonb,
  description text NOT NULL DEFAULT '',
  failures int NOT NULL DEFAULT 0,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS webhook_endpoints_agent_idx ON webhook_endpoints(agent_id);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id bigserial PRIMARY KEY,
  endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  event_id uuid NOT NULL,
  event text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts int NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_status int,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);
CREATE INDEX IF NOT EXISTS webhook_deliveries_due_idx ON webhook_deliveries(status, next_attempt_at);
CREATE INDEX IF NOT EXISTS webhook_deliveries_endpoint_idx ON webhook_deliveries(endpoint_id, id);

-- Replays of POSTs that carried an Idempotency-Key header. status_code NULL = still running.
CREATE TABLE IF NOT EXISTS idempotency_keys (
  api_key_id uuid NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
  key text NOT NULL,
  request_hash text NOT NULL,
  status_code int,
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (api_key_id, key)
);
