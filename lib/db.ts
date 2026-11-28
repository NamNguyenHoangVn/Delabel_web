import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data.db');
const globalForDb = globalThis as unknown as { db?: Database.Database };

export const db = globalForDb.db ?? new Database(dbPath);

if (process.env.NODE_ENV !== 'production') {
  globalForDb.db = db;
}

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    wallet_address TEXT NOT NULL UNIQUE,
    tier TEXT NOT NULL DEFAULT 'newbie',
    score REAL NOT NULL DEFAULT 0,
    answered_count INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    solo_streak INTEGER NOT NULL DEFAULT 0,
    total_earned REAL NOT NULL DEFAULT 0,
    redeemed REAL NOT NULL DEFAULT 0,
    test_passed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0,
    escrow_balance REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS samples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    mode TEXT,
    is_honeypot INTEGER NOT NULL DEFAULT 0,
    honeypot_answer TEXT,
    in_test_pool INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open',
    final_label TEXT,
    confidence REAL
  );

  CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sample_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    answer TEXT NOT NULL,
    kind TEXT NOT NULL,
    is_correct INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    sample_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    tx_signature TEXT,
    status TEXT NOT NULL DEFAULT 'unlocked'
  );
`);

function hasColumn(table: 'users' | 'companies' | 'payouts', column: string): boolean {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return columns.some((item) => item.name === column);
}

if (!hasColumn('users', 'solo_streak')) {
  db.exec('ALTER TABLE users ADD COLUMN solo_streak INTEGER NOT NULL DEFAULT 0');
}

if (!hasColumn('companies', 'escrow_balance')) {
  db.exec('ALTER TABLE companies ADD COLUMN escrow_balance REAL NOT NULL DEFAULT 0');
  db.exec('UPDATE companies SET escrow_balance = balance');
}

if (!hasColumn('payouts', 'status')) {
  db.exec("ALTER TABLE payouts ADD COLUMN status TEXT NOT NULL DEFAULT 'unlocked'");
}

db.prepare(`
  UPDATE payouts
  SET status = 'unlocked'
  WHERE status NOT IN ('audit_hold', 'unlocked', 'slashed')
`).run();
export interface UserRow {
  id: number;
  name: string;
  wallet_address: string;
  tier: 'newbie' | 'trusted';
  score: number;
  answered_count: number;
  streak: number;
  solo_streak: number;
  total_earned: number;
  redeemed: number;
  test_passed_at: string | null;
}

export interface UserWithBalances extends UserRow {
  unlocked_balance: number;
  held_balance: number;
}

export function getUserById(id: number): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
}

export function getUserWithBalances(id: number): UserWithBalances | undefined {
  const user = getUserById(id);
  if (!user) return undefined;

  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'unlocked' THEN amount ELSE 0 END), 0) AS unlocked,
      COALESCE(SUM(CASE WHEN status = 'audit_hold' THEN amount ELSE 0 END), 0) AS held
    FROM payouts
    WHERE user_id = ?
  `).get(id) as { unlocked: number; held: number };

  return {
    ...user,
    unlocked_balance: Math.max(0, Number((totals.unlocked - user.redeemed).toFixed(6))),
    held_balance: Number(totals.held.toFixed(6)),
  };
}
