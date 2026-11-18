-- Additive administration records; existing accounts, credentials and links stay intact.
CREATE TABLE IF NOT EXISTS sharing_approvals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  credential_id TEXT NOT NULL,
  attributes_json TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  request_key TEXT NOT NULL,
  expires_minutes INTEGER NOT NULL,
  single_use INTEGER NOT NULL DEFAULT 0,
  purpose TEXT NOT NULL,
  request_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined','cancelled')),
  admin_note TEXT,
  reviewed_by TEXT,
  verification_request_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_sharing_selection ON sharing_approvals(user_id,request_key) WHERE status='pending';
CREATE INDEX IF NOT EXISTS sharing_approval_owner ON sharing_approvals(user_id);
CREATE TABLE IF NOT EXISTS admin_audit (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS admin_audit_time ON admin_audit(created_at);
