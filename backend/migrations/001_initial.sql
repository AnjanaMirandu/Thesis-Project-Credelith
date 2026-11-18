-- PPDACV PostgreSQL schema. No sample users or credentials are inserted.

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    );

    CREATE TABLE IF NOT EXISTS universities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    );

    CREATE TABLE IF NOT EXISTS credentials (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      university_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      sd_jwt_token TEXT,
      issued_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      expires_at TEXT,
      revoked INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS credential_requests (
      created_sequence BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      request_type TEXT NOT NULL CHECK (request_type IN ('degree', 'enrolment')),
      full_name TEXT NOT NULL,
      student_number TEXT NOT NULL DEFAULT '',
      programme TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'fulfilled', 'declined', 'cancelled')),
      admin_note TEXT,
      reviewer_id TEXT,
      credential_id TEXT,
      catalogue_reference_json TEXT,
      created_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS verification_requests (
      created_sequence BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      token TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      single_use INTEGER DEFAULT 0,
      used INTEGER DEFAULT 0,
      cancelled_at TEXT,
      purpose TEXT NOT NULL DEFAULT 'custom',
      created_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    );

    CREATE TABLE IF NOT EXISTS disclosures (
      id TEXT PRIMARY KEY,
      verification_request_id TEXT NOT NULL,
      attribute_name TEXT NOT NULL,
      attribute_value TEXT,
      created_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    );

    CREATE TABLE IF NOT EXISTS sharing_history (
      id TEXT PRIMARY KEY,
      verifier TEXT,
      verification_request_id TEXT NOT NULL,
      credential_id TEXT NOT NULL,
      attributes_shared INTEGER,
      verification_status TEXT,
      created_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    );

    CREATE TABLE IF NOT EXISTS revocations (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      reason TEXT,
      revoked_at TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    );
  
ALTER TABLE verification_requests ADD COLUMN IF NOT EXISTS cancelled_at TEXT;
ALTER TABLE verification_requests ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'custom';
ALTER TABLE credential_requests ADD COLUMN IF NOT EXISTS catalogue_reference_json TEXT;
CREATE INDEX IF NOT EXISTS credentials_owner ON credentials(user_id);
CREATE INDEX IF NOT EXISTS credential_request_owner ON credential_requests(user_id);
CREATE INDEX IF NOT EXISTS verification_token ON verification_requests(token);
CREATE INDEX IF NOT EXISTS disclosure_link ON disclosures(verification_request_id);
CREATE INDEX IF NOT EXISTS sharing_history_link ON sharing_history(verification_request_id);
CREATE INDEX IF NOT EXISTS revocation_credential ON revocations(credential_id);
