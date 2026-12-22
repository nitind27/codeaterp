import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { normalizePaymentMode, todayISO } from '../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../lib/logger.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const [rows] = await pool.execute('SELECT * FROM wallet_transactions ORDER BY transaction_date DESC, created_at DESC');

    let totalAdded = 0;
    let totalWithdrawn = 0;
    const transactions = rows.map((r) => {
      const amt = parseFloat(r.amount || 0);
      if (r.transaction_type === 'Added') totalAdded += amt;
      else totalWithdrawn += amt;
      return {
        id: r.id,
        transactionType: r.transaction_type,
        amount: amt,
        transactionDate: r.transaction_date,
        paymentMode: r.payment_mode,
        purpose: r.purpose || '',
        notes: r.notes || '',
        createdAt: r.created_at,
      };
    });

    return NextResponse.json({
      success: true,
      summary: {
        totalAdded,
        totalWithdrawn,
        balance: totalAdded - totalWithdrawn,
      },
      transactions,
    });
  } catch (error) {
    console.error('Get wallet error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { transactionType = 'Added', amount, transactionDate, paymentMode = 'Cash', purpose, notes } = await req.json();
    const amt = parseFloat(amount || 0);
    if (amt <= 0) {
      return NextResponse.json({ error: 'Valid positive amount is required' }, { status: 400 });
    }

    const typeVal = transactionType === 'Withdrawn' ? 'Withdrawn' : 'Added';
    const mode = normalizePaymentMode(paymentMode);
    const dateVal = transactionDate || todayISO();

    const [res] = await pool.execute(
      `INSERT INTO wallet_transactions (transaction_type, amount, transaction_date, payment_mode, purpose, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [typeVal, amt, dateVal, mode, purpose || null, notes || null, authResult.user.id]
    );

    await logActivity(authResult.user.id, 'wallet_transaction', 'wallet', res.insertId, `${typeVal} ₹${amt}`, req);
    return NextResponse.json({ success: true, id: res.insertId, message: 'Wallet transaction recorded' }, { status: 201 });
  } catch (error) {
    console.error('Create wallet transaction error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
