import 'dotenv/config';
import { initStore, closeStore, store, databaseKind } from './lib/store';
import { TABLE_COLUMNS, readSqliteSnapshot, importSnapshot } from './lib/databaseTransfer';
import { createId, hashPassword } from './lib/auth';

async function main() {
  const command = process.argv[2] || 'check';
  if (!['check','migrate','import','bootstrap'].includes(command)) throw new Error('Use check, migrate, import or bootstrap.');
  if (!process.env.DATABASE_URL?.trim()) throw new Error('Set DATABASE_URL in the backend environment first. No database has been changed.');
  // Read and validate a source before connecting; never edit the original file.
  let snapshot;
  if (command === 'import') {
    const sourceIndex = process.argv.indexOf('--source');
    const filename = process.argv[sourceIndex + 1];
    if (sourceIndex < 0 || !filename) throw new Error('Specify --source with the path to the existing SQLite file.');
    snapshot = await readSqliteSnapshot(filename);
  }
  await initStore();
  if (command === 'import') {
    // No API instances should be serving the target during this one-time import.
    const counts = await store.transaction(async tx => {
      await tx.prepare(`LOCK TABLE ${Object.keys(TABLE_COLUMNS).join(',')} IN ACCESS EXCLUSIVE MODE`).run();
      return importSnapshot(tx, snapshot!);
    });
    console.log(JSON.stringify({ status: 'imported-and-verified', tables: counts }, null, 2));
  } else if (command === 'bootstrap') {
    const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.INITIAL_ADMIN_PASSWORD;
    const institution = process.env.INITIAL_INSTITUTION_NAME?.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || Buffer.byteLength(password) > 72 || !institution) throw new Error('Set INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_PASSWORD (12+ characters) and INITIAL_INSTITUTION_NAME in the backend environment.');
    const passwordHash = await hashPassword(password);
    await store.transaction(async tx => {
      await tx.prepare('LOCK TABLE users, universities IN ACCESS EXCLUSIVE MODE').run();
      if (Number((await tx.prepare('SELECT COUNT(*) AS count FROM users').get()).count) || Number((await tx.prepare('SELECT COUNT(*) AS count FROM universities').get()).count)) throw new Error('Bootstrap is only for an empty database. Use import to preserve existing accounts.');
      await tx.prepare('INSERT INTO universities (id,name) VALUES (?,?)').run(createId(),institution);
      await tx.prepare('INSERT INTO users (id,email,password_hash,role) VALUES (?,?,?,?)').run(createId(),email,passwordHash,'admin');
    });
    console.log('Initial administrator and institution created. No student records or credentials were generated. Remove INITIAL_ADMIN_PASSWORD from the environment.');
  } else {
    const counts: Record<string, number> = {};
    for (const table of Object.keys(TABLE_COLUMNS)) counts[table] = Number((await store.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()).count);
    console.log(JSON.stringify({ status: 'connected', database: databaseKind(), tables: counts }, null, 2));
  }
}

main().catch(error => {
  // Never print driver errors containing SQL parameters, passwords or hostnames.
  const safe = /^(Set |Use |Specify |The (SQLite|source)|Unsupported |Target |Verification |Bootstrap )/.test(error.message);
  console.error(safe ? error.message : `Database operation failed (${error.code || 'connection-or-migration-error'}). Check the backend configuration and database console.`);
  process.exitCode = 1;
}).finally(closeStore);
