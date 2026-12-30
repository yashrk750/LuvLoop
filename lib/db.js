import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sqliteSchema } from './schema.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const connectionString = process.env.DATABASE_URL;
let sqlite, pool, ready;
const seedRows = () => readFileSync(new URL('../activities.csv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).slice(1).map(line => {
    const [id, name, points, category] = line.split(',');
    return { id: Number(id), name, points: Number(points), category };
  });
const pgSql = sql => { let n = 0; return sql.replace(/\?/g, () => '$' + (++n)); };

async function initialize() {
  if (!connectionString) {
    if (process.env.VERCEL) {
      throw Object.assign(new Error('Set DATABASE_URL to a hosted Postgres connection string.'), { status: 503 });
    }
    const dir = process.env.LUVLOOP_DATA_DIR || path.join(root, 'data');
    mkdirSync(dir, { recursive: true });
    const { DatabaseSync } = await import('node:sqlite');
    sqlite = new DatabaseSync(path.join(dir, 'luvloop.sqlite'));
    sqlite.exec(sqliteSchema);
    if (!sqlite.prepare('SELECT id FROM activities WHERE couple_id IS NULL LIMIT 1').get()) {
      const insert = sqlite.prepare('INSERT INTO activities (id,name,points,category) VALUES (?,?,?,?)');
      for (const s of seedRows()) insert.run(s.id, s.name, s.points, s.category);
    }
    return;
  }
  const { default: pg } = await import('pg');
  pool = new pg.Pool({ connectionString, max: 3, connectionTimeoutMillis: 10000, options: '-c search_path=luvloop' });
  if (process.env.VERCEL) {
    const { attachDatabasePool } = await import('@vercel/functions');
    attachDatabasePool(pool);
  }
  const client = await pool.connect();
  let failed = false;
  try {
    await client.query('BEGIN');
    // Serialize initial schema creation across concurrent function instances.
    await client.query('SELECT pg_advisory_xact_lock(784392611)');
    await client.query('CREATE SCHEMA IF NOT EXISTS luvloop');
    const schema = sqliteSchema.replace('PRAGMA foreign_keys = ON;', '')
      .replaceAll('id INTEGER PRIMARY KEY', 'id SERIAL PRIMARY KEY')
      .replace('expires INTEGER NOT NULL', 'expires BIGINT NOT NULL');
    await client.query(schema);
    const found = await client.query('SELECT id FROM activities WHERE couple_id IS NULL LIMIT 1');
    if (!found.rowCount) {
      for (const s of seedRows()) {
        await client.query('INSERT INTO activities (name,points,category) VALUES ($1,$2,$3)', [s.name,s.points,s.category]);
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    failed = true;
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    if (failed) { await pool.end(); pool = undefined; }
  }
}
export function initDatabase() {
  if (!ready) ready = initialize().catch(error => { ready = undefined; throw error; });
  return ready;
}
export async function one(sql, ...args) {
  if (sqlite) return sqlite.prepare(sql).get(...args);
  const result = await pool.query(pgSql(sql), args);
  return result.rows[0];
}
export async function all(sql, ...args) {
  if (sqlite) return sqlite.prepare(sql).all(...args);
  return (await pool.query(pgSql(sql), args)).rows;
}
export async function run(sql, ...args) {
  if (sqlite) return sqlite.prepare(sql).run(...args);
  const needsId = /^INSERT INTO (couples|users|activities|awards|rewards)\b/i.test(sql);
  const result = await pool.query(pgSql(sql + (needsId ? ' RETURNING id' : '')), args);
  return { lastInsertRowid: result.rows[0]?.id, changes: result.rowCount };
}
