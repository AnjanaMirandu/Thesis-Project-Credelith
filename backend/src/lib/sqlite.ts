import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';

const DB_FILE = process.env.DB_FILE ?? path.join(__dirname, '../../data/database.sqlite3');

let SQL: any;
let dbFileBuffer: Uint8Array | null = null;
let _db: any = null;
let transactionActive = false;

function ensureDBLoaded() {
  if (_db) return _db;
  if (!SQL) throw new Error('sql.js not initialized');
  if (fs.existsSync(DB_FILE)) {
    dbFileBuffer = fs.readFileSync(DB_FILE);
    _db = new SQL.Database(dbFileBuffer);
  } else {
    _db = new SQL.Database();
  }
  return _db;
}

function persist() {
  if (!_db || transactionActive) return;
  const data = _db.export();
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

export const db = {
  async asyncTransaction<T>(work: () => Promise<T>): Promise<T> {
    if (transactionActive) throw new Error('Nested transactions are not supported');
    const database = ensureDBLoaded();
    database.run('BEGIN IMMEDIATE');
    transactionActive = true;
    try {
      const result = await work();
      database.run('COMMIT');
      transactionActive = false;
      persist();
      return result;
    } catch (error) {
      database.run('ROLLBACK');
      throw error;
    } finally { transactionActive = false; }
  },
  // Keep synchronous multi-record changes together and export only after commit.
  transaction<T>(work: () => T): T {
    if (transactionActive) throw new Error('Nested transactions are not supported');
    const database = ensureDBLoaded();
    database.run('BEGIN IMMEDIATE');
    transactionActive = true;
    let result: T;
    try {
      result = work();
      database.run('COMMIT');
    } catch (error) {
      database.run('ROLLBACK');
      throw error;
    } finally {
      transactionActive = false;
    }
    persist();
    return result;
  },
  exec(sql: string) {
    const d = ensureDBLoaded();
    return d.exec(sql);
  },
  prepare(sql: string) {
    const d = ensureDBLoaded();
    const stmt = d.prepare(sql);
    return {
      run: (...params: any[]) => {
        if (params.length) {
          stmt.bind(params);
        }
        stmt.step();
        const changes = d.getRowsModified();
        stmt.free();
        persist();
        return { changes };
      },
      get: (...params: any[]) => {
        if (params.length) {
          stmt.bind(params);
        }
        const row = stmt.step() ? stmt.getAsObject() : undefined;
        stmt.free();
        return row;
      },
      all: (...params: any[]) => {
        if (params.length) {
          stmt.bind(params);
        }
        const rows: any[] = [];
        while (stmt.step()) { rows.push(stmt.getAsObject()); }
        stmt.free();
        return rows;
      }
    };
  }
};

export async function initDb() {
  const wasmPath = path.join(__dirname, '../../node_modules/sql.js/dist/sql-wasm.wasm');
  const wasmBinary = fs.readFileSync(wasmPath);
  const wasmArray = new Uint8Array(wasmBinary).buffer;
  SQL = await initSqlJs({ wasmBinary: wasmArray as ArrayBuffer });
  ensureDBLoaded();

  // Create tables (use exec)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS universities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS credentials (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      university_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      sd_jwt_token TEXT,
      issued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      revoked INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS credential_requests (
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      resolved_at DATETIME
    );
    DROP INDEX IF EXISTS one_pending_credential_request;
    CREATE INDEX IF NOT EXISTS pending_request_lookup
      ON credential_requests(user_id, request_type) WHERE status = 'pending';

    CREATE TABLE IF NOT EXISTS verification_requests (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      token TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      single_use INTEGER DEFAULT 0,
      used INTEGER DEFAULT 0,
      cancelled_at DATETIME,
      purpose TEXT NOT NULL DEFAULT 'custom',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS disclosures (
      id TEXT PRIMARY KEY,
      verification_request_id TEXT NOT NULL,
      attribute_name TEXT NOT NULL,
      attribute_value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sharing_history (
      id TEXT PRIMARY KEY,
      verifier TEXT,
      verification_request_id TEXT NOT NULL,
      credential_id TEXT NOT NULL,
      attributes_shared INTEGER,
      verification_status TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS revocations (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      reason TEXT,
      revoked_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.exec(fs.readFileSync(path.join(__dirname,'../../migrations/003_administration.sql'),'utf8'));
  // Add link controls without replacing existing credentials or sharing history.
  const requestColumns = db.prepare('PRAGMA table_info(verification_requests)').all().map(column => column.name);
  if (!requestColumns.includes('cancelled_at')) db.exec('ALTER TABLE verification_requests ADD COLUMN cancelled_at DATETIME');
  if (!requestColumns.includes('purpose')) db.exec("ALTER TABLE verification_requests ADD COLUMN purpose TEXT NOT NULL DEFAULT 'custom'");
  const documentRequestColumns = db.prepare('PRAGMA table_info(credential_requests)').all().map(column => column.name);
  if (!documentRequestColumns.includes('catalogue_reference_json')) db.exec('ALTER TABLE credential_requests ADD COLUMN catalogue_reference_json TEXT');

  // Seed institutional defaults if missing, while keeping credentials aligned with the current academic profile.
  const institutionName = 'Northbridge University';
  const adminEmail = 'admin@northbridge.edu';
  const studentEmail = 'student@northbridge.edu';
  const adminPassword = 'NorthbridgeAdmin!2026';
  const studentPassword = 'NorthbridgeStudent!2026';

  const uni = db.prepare('SELECT id FROM universities WHERE name = ?').get(institutionName);
  const { randomUUID: uuidv4 } = await import('node:crypto');
  const uniId = uni ? uni.id : uuidv4();
  if (!uni) {
    db.prepare('INSERT INTO universities (id, name) VALUES (?, ?)').run(uniId, institutionName);
  }

  const bcrypt = await import('bcrypt');
  const adminHash = await bcrypt.hash(adminPassword, 10);
  const studentHash = await bcrypt.hash(studentPassword, 10);

  const adminUser = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
  if (!adminUser) {
    const adminId = uuidv4();
    db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(adminId, adminEmail, adminHash, 'admin');
  }

  const studentUser = db.prepare('SELECT id FROM users WHERE email = ?').get(studentEmail);
  if (!studentUser) {
    const studentId = uuidv4();
    db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(studentId, studentEmail, studentHash, 'student');
    const credential = {
      fullName: 'Alicia Morgan',
      university: institutionName,
      programme: 'Software Engineering',
      status: 'Active',
      studyYear: 3,
      studentId: 'S-0001',
      degree: 'Bachelor of Science',
      graduationYear: 2024,
      qualificationLevel: 'EQF 6'
    };
    const credId = uuidv4();
    db.prepare('INSERT INTO credentials (id, user_id, university_id, payload_json, issued_at, expires_at, revoked) VALUES (?, ?, ?, ?, datetime("now"), ?, 0)')
      .run(credId, studentId, uniId, JSON.stringify(credential), null);
  }
  // Persist DB file
  persist();
}

