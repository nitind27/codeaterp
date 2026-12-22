import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { normalizePaymentMode } from '../../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../../lib/logger.js';

export async function PUT(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const { transactionType, amount, transactionDate, paymentMode, purpose, notes } = await req.json();

    await pool.execute(
      `UPDATE wallet_transactions SET
        transaction_type = COALESCE(?, transaction_type),
        amount = COALESCE(?, amount),
        transaction_date = COALESCE(?, transaction_date),
        payment_mode = COALESCE(?, payment_mode),
        purpose = ?,
        notes = ?
       WHERE id = ?`,
      [
        transactionType === 'Withdrawn' ? 'Withdrawn' : transactionType === 'Added' ? 'Added' : null,
        amount !== undefined ? parseFloat(amount) : null,
        transactionDate || null,
        paymentMode ? normalizePaymentMode(paymentMode) : null,
        purpose ?? null,
        notes ?? null,
        id,
      ]
    );

    await logActivity(authResult.user.id, 'update_wallet', 'wallet', id, `Updated wallet transaction #${id}`, req);
    return NextResponse.json({ success: true, message: 'Wallet transaction updated' });
  } catch (error) {
    console.error('Update wallet error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    await pool.execute('DELETE FROM wallet_transactions WHERE id = ?', [id]);
    await logActivity(authResult.user.id, 'delete_wallet', 'wallet', id, `Deleted wallet transaction #${id}`, req);
    return NextResponse.json({ success: true, message: 'Wallet transaction deleted' });
  } catch (error) {
    console.error('Delete wallet error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
