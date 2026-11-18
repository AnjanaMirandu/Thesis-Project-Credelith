import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import initSqlJs from 'sql.js';
import { Queries } from './store';

export const TABLE_COLUMNS: Record<string, string[]> = {
  users: ['id','email','password_hash','role','created_at'],
  universities: ['id','name','created_at'],
  credentials: ['id','user_id','university_id','payload_json','sd_jwt_token','issued_at','expires_at','revoked'],
  credential_requests: ['id','user_id','request_type','full_name','student_number','programme','message','status','admin_note','reviewer_id','credential_id','catalogue_reference_json','created_at','resolved_at'],
  verification_requests: ['id','credential_id','token','payload_json','expires_at','single_use','used','cancelled_at','purpose','created_at'],
  disclosures: ['id','verification_request_id','attribute_name','attribute_value','created_at'],
  sharing_history: ['id','verifier','verification_request_id','credential_id','attributes_shared','verification_status','created_at'],
  revocations: ['id','credential_id','reason','revoked_at'],
  sharing_approvals: ['id','user_id','credential_id','attributes_json','payload_json','request_key','expires_minutes','single_use','purpose','request_note','status','admin_note','reviewed_by','verification_request_id','created_at','reviewed_at'],
  admin_audit: ['id','actor_id','action','target_type','target_id','note','created_at'],
};
export type Snapshot = Record<string, { columns: string[]; rows: any[][] }>;

export async function readSqliteSnapshot(filename: string): Promise<Snapshot> {
  const wasm = new Uint8Array(fs.readFileSync(path.join(__dirname, '../../node_modules/sql.js/dist/sql-wasm.wasm')));
  const SQL = await initSqlJs({ wasmBinary: wasm.buffer });
  const source = new SQL.Database(fs.readFileSync(filename));
  try {
    const integrity = source.exec('PRAGMA integrity_check')[0]?.values[0]?.[0];
    if (integrity !== 'ok') throw new Error('The SQLite source failed its integrity check.');
    const names = source.exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0]?.values.map(row => row[0]) ?? [];
    if (!names.includes('users') || !names.includes('universities')) throw new Error('The source is not a PPDACV database.');
    const snapshot: Snapshot = {};
    for (const [table, allowed] of Object.entries(TABLE_COLUMNS)) {
      if (!names.includes(table)) { snapshot[table] = { columns: allowed, rows: [] }; continue; }
      const available = source.exec(`PRAGMA table_info(${table})`)[0].values.map(row => String(row[1]));
      if (available.some(column => !allowed.includes(column))) throw new Error(`Unsupported source columns in ${table}; no records have been imported.`);
      // Read insertion order so PostgreSQL identity columns preserve tie ordering.
      const result = source.exec(`SELECT ${available.join(',')} FROM ${table} ORDER BY rowid`)[0];
      snapshot[table] = { columns: available, rows: result?.values ?? [] };
    }
    return snapshot;
  } finally { source.close(); }
}

function digest(rows: any[][]) {
  // Sort by primary key, comparing values exactly without logging private data.
  return crypto.createHash('sha256').update(JSON.stringify([...rows].sort((a,b) => String(a[0]).localeCompare(String(b[0]))))).digest('hex');
}

export async function importSnapshot(tx: Queries, snapshot: Snapshot) {
  for (const table of Object.keys(TABLE_COLUMNS)) {
    const count = await tx.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
    if (Number(count.count) !== 0) throw new Error(`Target ${table} is not empty. Import was refused to protect existing records.`);
  }
  const counts: Record<string, number> = {};
  for (const table of Object.keys(TABLE_COLUMNS)) {
    const { columns, rows } = snapshot[table];
    if (columns.some(column => !TABLE_COLUMNS[table].includes(column))) throw new Error('Unsupported snapshot columns.');
    for (const row of rows) {
      await tx.prepare(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`).run(...row);
    }
    const imported = await tx.prepare(`SELECT ${columns.join(',')} FROM ${table} ORDER BY id`).all();
    if (digest(rows) !== digest(imported.map(row => columns.map(column => row[column])))) throw new Error(`Verification failed for ${table}. The import will roll back.`);
    counts[table] = rows.length;
  }
  return counts;
}
