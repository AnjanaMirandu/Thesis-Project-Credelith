import { Pool, PoolClient } from 'pg';
import { db as sqlite, initDb as initSqlite } from './sqlite';
import { POSTGRES_SCHEMA } from './schema';

export interface Queries {
  prepare(sql: string): {
    run(...params: any[]): Promise<{ changes: number }>;
    get(...params: any[]): Promise<any | undefined>;
    all(...params: any[]): Promise<any[]>;
  };
}
type Executor = (sql: string, params: any[]) => Promise<{ rows: any[]; rowCount: number | null }>;

// Application SQL uses positional '?' bindings. Quoted SQL text is left intact.
export function postgresSql(sql: string) {
  let index = 0;
  return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?|\b([a-z]+)\.rowid\b/g, (token, alias) =>
    token === '?' ? `$${++index}` : alias ? `${alias}.created_sequence` : token);
}

export function postgresQueries(execute: Executor): Queries {
  return { prepare: sql => ({
    run: async (...params) => ({ changes: (await execute(postgresSql(sql), params)).rowCount ?? 0 }),
    get: async (...params) => (await execute(postgresSql(sql), params)).rows[0],
    all: async (...params) => (await execute(postgresSql(sql), params)).rows,
  }) };
}

let pool: Pool | undefined;
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => undefined);
  return result;
}
const localQueries: Queries = { prepare: sql => ({
  run: async (...params) => sqlite.prepare(sql).run(...params),
  get: async (...params) => sqlite.prepare(sql).get(...params),
  all: async (...params) => sqlite.prepare(sql).all(...params),
}) };
function remoteQueries(client: Pool | PoolClient) {
  return postgresQueries(async (sql, params) => client.query(sql, params));
}

export const store: Queries & { transaction<T>(work: (tx: Queries) => Promise<T>): Promise<T> } = {
  prepare: sql => ({
    run: (...params) => pool ? remoteQueries(pool).prepare(sql).run(...params) : serial(() => localQueries.prepare(sql).run(...params)),
    get: (...params) => pool ? remoteQueries(pool).prepare(sql).get(...params) : serial(() => localQueries.prepare(sql).get(...params)),
    all: (...params) => pool ? remoteQueries(pool).prepare(sql).all(...params) : serial(() => localQueries.prepare(sql).all(...params)),
  }),
  async transaction<T>(work: (tx: Queries) => Promise<T>) {
    if (!pool) return serial(() => sqlite.asyncTransaction(() => work(localQueries)));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(remoteQueries(client));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  },
};

export function databaseKind() { return pool ? 'postgres' : 'sqlite'; }
export function isUniqueViolation(error: any) {
  return error?.code === '23505' || /UNIQUE constraint failed/i.test(error?.message ?? '');
}

export async function initStore() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) { await initSqlite(); return; }
  if (pool) return;
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  // Verify the cloud server certificate; never disable TLS verification.
  for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslnegotiation']) parsed.searchParams.delete(key);
  const candidate = new Pool({ connectionString: parsed.toString(), ssl: { rejectUnauthorized: true },
    max: 5, connectionTimeoutMillis: 15000, idleTimeoutMillis: 10000, statement_timeout: 15000,
    options: '-c timezone=UTC' });
  candidate.on('error', () => console.error('A database connection was interrupted. The pool will reconnect.'));
  let client: PoolClient | undefined;
  try {
    client = await candidate.connect();
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(710302026)');
    await client.query(POSTGRES_SCHEMA);
    await client.query('COMMIT');
    pool = candidate;
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    client?.release();
    await candidate.end();
    throw error;
  }
  client.release();
}

export async function closeStore() { const current = pool; pool = undefined; if (current) await current.end(); }
