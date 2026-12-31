import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { createVerificationToken, latestTokenAgeMs } from '@/lib/tokens';
import { sendVerificationEmail } from '@/lib/email';
import { RESEND_COOLDOWN_MS } from '@/lib/constants';

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== 'string' || !email.trim()) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const res = await pool.query(
      'SELECT id, username, email, email_verified FROM "User" WHERE LOWER(email) = LOWER($1)',
      [email.trim()]
    );

    // Same public response as forgot-password: do not reveal whether the account exists.
    if (res.rowCount === 0) {
      return NextResponse.json({ success: 'ok' });
    }

    const user = res.rows[0];
    if (!user.email || user.email_verified) {
      return NextResponse.json({ success: 'ok' });
    }

    const tokenAgeMs = await latestTokenAgeMs(user.id, 'email_verify');
    if (tokenAgeMs !== null && tokenAgeMs < RESEND_COOLDOWN_MS) {
      return NextResponse.json({ success: 'ok' });
    }

    const token = await createVerificationToken(user.id, 'email_verify');
    await sendVerificationEmail(user.email, token, user.username);

    return NextResponse.json({ success: 'ok' });
  } catch (error) {
    console.error('Resend verification error:', error);
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 });
  }
}
