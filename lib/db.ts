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
    total_earned REAL NOT NULL DEFAULT 0,
    redeemed REAL NOT NULL DEFAULT 0,
    test_passed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0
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
    status TEXT NOT NULL
  );
`);

export interface UserRow {
  id: number;
  name: string;
  wallet_address: string;
  tier: 'newbie' | 'trusted';
  score: number;
  answered_count: number;
  streak: number;
  total_earned: number;
  redeemed: number;
  test_passed_at: string | null;
}

export function getUserById(id: number): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
}
