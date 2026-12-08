import { db } from '../lib/db';
import { QUALIFICATION_QUESTIONS } from '../lib/seed-data';

function seed() {
  console.log('Resetting DeLabel demo data…');
  db.exec(`
    DELETE FROM payouts;
    DELETE FROM assignments;
    DELETE FROM samples;
    DELETE FROM companies;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);

  const companyResult = db
    .prepare('INSERT INTO companies (name, balance, escrow_balance) VALUES (?, ?, ?)')
    .run('SaigonAI Labs', 10.0, 10.0);
  const companyId = Number(companyResult.lastInsertRowid);
  const insertQuestion = db.prepare(`
    INSERT INTO samples (
      company_id, text, option_a, option_b, mode, is_honeypot,
      honeypot_answer, in_test_pool, status
    ) VALUES (?, ?, ?, ?, NULL, 1, 'A', 1, 'open')
  `);

  const insertAll = db.transaction(() => {
    for (const question of QUALIFICATION_QUESTIONS) {
      insertQuestion.run(companyId, question.text, question.option_a, question.option_b);
    }
  });
  insertAll();

  console.log('Seed complete: SaigonAI Labs (10.0 SOL) and 20 English qualification questions.');
}

seed();
