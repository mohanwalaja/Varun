import mysql from 'mysql2/promise';
import { config } from '../config.js';

/**
 * Thin database facade with two interchangeable drivers.
 *
 *  - `mysql`  : production driver (MySQL 8 / MariaDB 10.6+) — see server/db/schema.mysql.sql
 *  - `sqlite` : zero-setup driver used when no MySQL server is configured, so the
 *               studio can be run and honestly tested locally. Same schema,
 *               same SQL surface, same migrations.
 *
 * All application code uses parameter placeholders written as `?` and only the
 * helpers below, so behaviour is identical on both drivers.
 */

let pool = null;
let sqlite = null;
let dialect = null;

const MYSQL_DUPLICATE = new Set(['ER_DUP_ENTRY', 'ER_DUP_KEYNAME']);
const SQLITE_DUPLICATE = /UNIQUE constraint failed|PRIMARY KEY constraint failed/i;

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export function isSqlite() {
  return dialect === 'sqlite';
}

export function now() {
  return nowIso();
}

/** Convert `?` placeholders + array into a positional/typed binding set. */
function toPgLike(sql, params) {
  return { sql, params };
}

/**
 * Detect whether a prepared statement reads or writes. node:sqlite's StatementSync
 * has no `isReadOnly` flag, so we inspect the SQL keyword and the column count.
 */
function isReadStatement(stmt, sql) {
  const head = String(sql).trim().slice(0, 12).toUpperCase();
  if (head.startsWith('SELECT') || head.startsWith('WITH') || head.startsWith('PRAGMA') || head.startsWith('EXPLAIN')) {
    return true;
  }
  try {
    const cols = stmt.columns();
    return Array.isArray(cols) && cols.length > 0;
  } catch {
    return false;
  }
}

/** SQLite lacks MySQL's `NOW()`; the app always binds timestamps explicitly. */
function sqliteCompat(sql) {
  return sql
    .replace(/\bNOW\(\)/gi, "datetime('now')")
    .replace(/\bCURDATE\(\)/gi, "date('now')")
    .replace(/\bIFNULL\(/gi, 'IFNULL(')
    .replace(/\bCONCAT\(/gi, 'CONCAT(');
}

export async function initDb() {
  if (pool || sqlite) return { dialect };
  if (config.database.client === 'mysql') {
    pool = mysql.createPool({
      host: config.database.host,
      port: config.database.port,
      user: config.database.user,
      password: config.database.password,
      database: config.database.database,
      waitForConnections: true,
      connectionLimit: config.database.connectionLimit,
      queueLimit: 0,
      charset: 'utf8mb4_unicode_ci',
      timezone: 'Z',
      decimalNumbers: true,
      multipleStatements: false,
    });
    await pool.query('SELECT 1 AS ok');
    dialect = 'mysql';
  } else {
    const { DatabaseSync } = await import('node:sqlite');
    sqlite = new DatabaseSync(config.database.sqliteFile);
    sqlite.exec('PRAGMA journal_mode = WAL');
    sqlite.exec('PRAGMA foreign_keys = ON');
    sqlite.exec('PRAGMA busy_timeout = 5000');
    dialect = 'sqlite';
  }
  return { dialect };
}

export function rawDriver() {
  return pool || sqlite;
}

function normaliseError(err) {
  const guarded = err instanceof Error ? err : new Error(String(err));
  const code = guarded.code || '';
  guarded.isDuplicate =
    MYSQL_DUPLICATE.has(code) || SQLITE_DUPLICATE.test(guarded.message || '');
  guarded.isForeignKey = code === 'ER_NO_REFERENCED_ROW_2' || /FOREIGN KEY constraint failed/i.test(guarded.message || '');
  return guarded;
}

/** Run a statement. Returns { rows, affectedRows, insertId }. */
export async function query(sql, params = []) {
  const { sql: s0, params: p0 } = toPgLike(sql, params);
  try {
    if (dialect === 'mysql') {
      const [result] = await pool.query(s0, p0);
      if (Array.isArray(result)) return { rows: result, affectedRows: result.length };
      return { rows: [], affectedRows: result.affectedRows, insertId: result.insertId };
    }
    const stmt = sqlite.prepare(sqliteCompat(s0));
    if (isReadStatement(stmt, s0)) {
      const rows = p0.length ? stmt.all(...p0) : stmt.all();
      return { rows: rows ?? [], affectedRows: 0 };
    }
    const info = p0.length ? stmt.run(...p0) : stmt.run();
    return { rows: [], affectedRows: info.changes ?? 0, insertId: Number(info.lastInsertRowid) };
  } catch (err) {
    throw normaliseError(err);
  }
}

export async function all(sql, params = []) {
  const result = await query(sql, params);
  // The node:sqlite driver returns an array of row objects; the mysql2 driver
  // returns [rows, fields]. Normalise so every caller sees a plain array.
  const rows = Array.isArray(result) ? result[0] : result.rows;
  return Array.isArray(rows) ? rows : [];
}

export async function get(sql, params = []) {
  const rows = await all(sql, params);
  return rows[0] || null;
}

export async function run(sql, params = []) {
  return query(sql, params);
}

/**
 * Insert helper: `insert('services', {a: 1, b: 2})`.
 * Values are always parameterised.
 */
export async function insert(table, data) {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  if (!keys.length) throw new Error(`insert(${table}) called with no columns`);
  const cols = keys.map((k) => `\`${k}\``).join(', ');
  const marks = keys.map(() => '?').join(', ');
  const values = keys.map((k) => toParam(data[k]));
  const res = await query(`INSERT INTO \`${table}\` (${cols}) VALUES (${marks})`, values);
  return res.insertId;
}

export async function update(table, data, where, whereParams = []) {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  if (!keys.length) return 0;
  const setSql = keys.map((k) => `\`${k}\` = ?`).join(', ');
  const values = keys.map((k) => toParam(data[k])).concat(whereParams.map(toParam));
  const res = await query(`UPDATE \`${table}\` SET ${setSql} WHERE ${where}`, values);
  return res.affectedRows;
}

export async function remove(table, where, whereParams = []) {
  const res = await query(`DELETE FROM \`${table}\` WHERE ${where}`, whereParams.map(toParam));
  return res.affectedRows;
}

/** SQLite only accepts null/number/string/bigint/buffer — normalise everything else. */
function toParam(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof Date) return v.toISOString().replace('T', ' ').slice(0, 19);
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}

/** Small transaction helper. */
export async function transaction(fn) {
  if (dialect === 'mysql') {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const tx = {
        query: async (sql, params = []) => {
          const [result] = await conn.query(sql, params.map(toParam));
          return Array.isArray(result)
            ? { rows: result, affectedRows: result.length }
            : { rows: [], affectedRows: result.affectedRows, insertId: result.insertId };
        },
        all: async (sql, params = []) => {
          const [rows] = await conn.query(sql, params.map(toParam));
          return rows;
        },
        get: async (sql, params = []) => {
          const [rows] = await conn.query(sql, params.map(toParam));
          return rows[0] || null;
        },
        insert: async (table, data) => {
          const keys = Object.keys(data).filter((k) => data[k] !== undefined);
          const cols = keys.map((k) => `\`${k}\``).join(', ');
          const marks = keys.map(() => '?').join(', ');
          const [r] = await conn.query(
            `INSERT INTO \`${table}\` (${cols}) VALUES (${marks})`,
            keys.map((k) => toParam(data[k])),
          );
          return r.insertId;
        },
      };
      const result = await fn(tx);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw normaliseError(err);
    } finally {
      conn.release();
    }
  }
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    const tx = {
      query: async (sql, params = []) => {
        const stmt = sqlite.prepare(sqliteCompat(sql));
        if (isReadStatement(stmt, sql)) return { rows: stmt.all(...params.map(toParam)), affectedRows: 0 };
        const info = stmt.run(...params.map(toParam));
        return { rows: [], affectedRows: info.changes ?? 0, insertId: Number(info.lastInsertRowid) };
      },
      all: async (sql, params = []) => sqlite.prepare(sqliteCompat(sql)).all(...params.map(toParam)),
      get: async (sql, params = []) =>
        sqlite.prepare(sqliteCompat(sql)).get(...params.map(toParam)) || null,
      insert: async (table, data) => {
        const keys = Object.keys(data).filter((k) => data[k] !== undefined);
        const cols = keys.map((k) => `\`${k}\``).join(', ');
        const marks = keys.map(() => '?').join(', ');
        const info = sqlite
          .prepare(`INSERT INTO \`${table}\` (${cols}) VALUES (${marks})`)
          .run(...keys.map((k) => toParam(data[k])));
        return Number(info.lastInsertRowid);
      },
    };
    const result = await fn(tx);
    sqlite.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      sqlite.exec('ROLLBACK');
    } catch {
      /* already rolled back */
    }
    throw normaliseError(err);
  }
}

export async function closeDb() {
  if (pool) await pool.end();
  if (sqlite) sqlite.close();
  pool = null;
  sqlite = null;
  dialect = null;
}
