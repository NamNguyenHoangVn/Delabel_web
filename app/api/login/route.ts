import { randomInt } from 'node:crypto';
import { Keypair } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import type { UserRow } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 });
    }

    if (body.demo === true) {
      const name = `Alex_${randomInt(100, 1000)}`;
      const keypair = await Keypair.generate();
      const wallet_address = keypair.publicKey.toBase58();
      const user = db.transaction(() => {
        const info = db.prepare(`
          INSERT INTO users (name, wallet_address, tier, score, answered_count, streak, total_earned, redeemed)
          VALUES (?, ?, 'newbie', 0, 0, 0, 0, 0)
        `).run(name, wallet_address);
        const created = db.prepare('SELECT * FROM users WHERE id = ?')
          .get(Number(info.lastInsertRowid)) as UserRow | undefined;
        if (!created) throw new Error('Demo contributor account could not be loaded after creation.');
        return created;
      })();

      return NextResponse.json({
        user: {
          ...user,
          wallet: user.wallet_address,
          balance: user.total_earned,
        },
      });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const wallet_address = typeof body.wallet_address === 'string' ? body.wallet_address.trim() : '';
    if (!name || !wallet_address) {
      return NextResponse.json({ error: 'Name and wallet_address are required.' }, { status: 400 });
    }

    const findUser = db.prepare('SELECT * FROM users WHERE wallet_address = ?');
    const insertUser = db.prepare(`
      INSERT INTO users (name, wallet_address, tier, score, answered_count, streak, total_earned, redeemed)
      VALUES (?, ?, 'newbie', 0, 0, 0, 0, 0)
    `);
    const updateName = db.prepare('UPDATE users SET name = ? WHERE id = ?');
    const login = db.transaction(() => {
      let user = findUser.get(wallet_address) as UserRow | undefined;
      if (!user) {
        const info = insertUser.run(name, wallet_address);
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid)) as UserRow | undefined;
      } else if (user.name !== name) {
        updateName.run(name, user.id);
        user = findUser.get(wallet_address) as UserRow | undefined;
      }
      if (!user) throw new Error('Contributor account could not be loaded after login.');
      return user;
    });
    const user = login();
    return NextResponse.json({
      user: {
        ...user,
        wallet: user.wallet_address,
        balance: user.total_earned,
      },
    });
  } catch (err) {
    console.error('Contributor login failed:', err);
    return NextResponse.json({ error: 'Sign-in failed.' }, { status: 500 });
  }
}
