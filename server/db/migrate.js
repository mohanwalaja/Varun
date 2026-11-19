import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { initDb, isSqlite, query, all, get, insert, run } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Ordered migrations. Each entry runs once and is recorded in schema_migrations. */
const MIGRATIONS = [
  {
    id: '001_core',
    up: async () => {
      const mysqlSchema = fs.readFileSync(path.join(__dirname, 'schema.mysql.sql'), 'utf8');
      const sqliteSchema = fs.readFileSync(path.join(__dirname, 'schema.sqlite.sql'), 'utf8');
      const schema = isSqlite() ? sqliteSchema : mysqlSchema;
      if (isSqlite()) {
        const { rawDriver } = await import('./index.js');
        rawDriver().exec(schema);
      } else {
        const statements = schema
          .split(/;\s*\n/)
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith('--'));
        for (const stmt of statements) await query(stmt);
      }
    },
  },
  {
    id: '002_indexes',
    up: async () => {
      // Portable secondary indexes that both engines understand.
      const stmts = isSqlite()
        ? [
            'CREATE INDEX IF NOT EXISTS idx_posts_status ON social_posts(status, scheduled_at)',
            'CREATE INDEX IF NOT EXISTS idx_posts_campaign ON social_posts(campaign_id)',
            'CREATE INDEX IF NOT EXISTS idx_assets_occasion ON poster_assets(occasion_type, occasion_id)',
            'CREATE INDEX IF NOT EXISTS idx_analytics_target ON post_analytics(post_target_id)',
            'CREATE INDEX IF NOT EXISTS idx_festivals_date ON festivals(calendar_date)',
          ]
        : [];
      for (const s of stmts) await query(s);
    },
  },
];

export async function migrate({ silent = false } = {}) {
  await initDb();
  await query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id VARCHAR(120) PRIMARY KEY,
    applied_at DATETIME NOT NULL
  )`);
  const applied = new Set((await all('SELECT id FROM schema_migrations')).map((r) => r.id));
  for (const m of MIGRATIONS) {
    if (applied.has(m.id)) continue;
    await m.up();
    // Record before the next migration runs: a concurrent boot may already have
    // applied the same DDL (every statement is CREATE ... IF NOT EXISTS).
    try {
      await insert('schema_migrations', { id: m.id, applied_at: new Date().toISOString().slice(0, 19) });
    } catch (err) {
      if (!err.isDuplicate) throw err;
    }
    if (!silent) console.log(`[db] applied migration ${m.id}`);
  }
  return true;
}

/** Ensure at least one administrator exists. Passwords are created by the operator. */
export async function ensureAdminBootstrap() {
  const count = await get('SELECT COUNT(*) AS n FROM users');
  if (Number(count.n) > 0) return false;
  const email = process.env.ADMIN_EMAIL || 'admin@astrosivam.com';
  const password = process.env.ADMIN_PASSWORD || '';
  const { hashPassword } = await import('../lib/passwords.js');
  const temp = password || (await import('../lib/passwords.js')).generatePassword(14);
  await insert('users', {
    email: email.toLowerCase(),
    name: 'Studio Administrator',
    password_hash: await hashPassword(temp),
    role: 'admin',
    is_active: 1,
    must_change_password: password ? 0 : 1,
    created_at: new Date().toISOString().slice(0, 19),
  });
  const file = path.join(config.database.sqliteFile.replace(/\.sqlite$/, '') + '-admin-credentials.txt');
  fs.writeFileSync(
    file,
    `ASTRO SIVAM Marketing Studio — initial administrator\nlogin: ${email}\npassword: ${temp}\n\nChange this password after signing in.\n`,
    { mode: 0o600 },
  );
  console.log(`[db] created bootstrap administrator ${email}`);
  console.log(`[db] credentials written to ${file}`);
  return true;
}

/** Create the database itself when using MySQL (idempotent). */
export async function ensureMysqlDatabase() {
  if (config.database.client !== 'mysql') return;
  const mysql = (await import('mysql2/promise')).default;
  const conn = await mysql.createConnection({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${config.database.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await conn.end();
}

if (process.argv[1] && process.argv[1].endsWith('migrate.js')) {
  (async () => {
    await ensureMysqlDatabase();
    await migrate();
    await ensureAdminBootstrap();
    const { closeDb } = await import('./index.js');
    await closeDb();
    console.log('[db] migration complete');
  })().catch((err) => {
    console.error('[db] migration failed:', err.message);
    process.exit(1);
  });
}

export { run };
