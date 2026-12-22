import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { normalizePaymentMode } from '../../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../../lib/logger.js';

const VALID_TYPES = ['Personal', 'Office', 'Project', 'Salary', 'Software', 'Marketing', 'Other'];

export async function PUT(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const { expenseType, amount, expenseDate, paymentMode, vendor, purpose, notes } = await req.json();

    await pool.execute(
      `UPDATE company_expenses SET
        expense_type = COALESCE(?, expense_type),
        amount = COALESCE(?, amount),
        expense_date = COALESCE(?, expense_date),
        payment_mode = COALESCE(?, payment_mode),
        vendor = ?,
        purpose = ?,
        notes = ?
       WHERE id = ?`,
      [
        expenseType && VALID_TYPES.includes(expenseType) ? expenseType : null,
        amount !== undefined ? parseFloat(amount) : null,
        expenseDate || null,
        paymentMode ? normalizePaymentMode(paymentMode) : null,
        vendor ?? null,
        purpose ?? null,
        notes ?? null,
        id,
      ]
    );

    await logActivity(authResult.user.id, 'update_company_expense', 'company_expense', id, `Updated expense #${id}`, req);
    return NextResponse.json({ success: true, message: 'Expense updated successfully' });
  } catch (error) {
    console.error('Update company expense error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    await pool.execute('DELETE FROM company_expenses WHERE id = ?', [id]);
    await logActivity(authResult.user.id, 'delete_company_expense', 'company_expense', id, `Deleted expense #${id}`, req);
    return NextResponse.json({ success: true, message: 'Expense deleted' });
  } catch (error) {
    console.error('Delete company expense error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
