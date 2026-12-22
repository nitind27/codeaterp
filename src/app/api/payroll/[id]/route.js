import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { normalizePaymentMode, todayISO } from '../../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../../lib/logger.js';

export async function PUT(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const body = await req.json();
    const [rows] = await pool.execute(
      `SELECT p.*, e.first_name, e.last_name FROM payroll_records p JOIN employees e ON p.employee_id = e.id WHERE p.id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Payroll record not found' }, { status: 404 });
    }
    const existing = rows[0];

    const basic = body.basicSalary !== undefined ? parseFloat(body.basicSalary) : parseFloat(existing.basic_salary);
    const allow = body.allowances !== undefined ? parseFloat(body.allowances) : parseFloat(existing.allowances);
    const bon = body.bonus !== undefined ? parseFloat(body.bonus) : parseFloat(existing.bonus);
    const ded = body.deductions !== undefined ? parseFloat(body.deductions) : parseFloat(existing.deductions);
    const net = Math.max(0, basic + allow + bon - ded);
    const nextStatus = body.paymentStatus || existing.payment_status;
    const pDate = nextStatus === 'paid' ? (body.paymentDate || existing.payment_date || todayISO()) : null;
    const pMode = body.paymentMode ? normalizePaymentMode(body.paymentMode) : existing.payment_mode;

    await pool.execute(
      `UPDATE payroll_records SET
        basic_salary = ?, allowances = ?, bonus = ?, deductions = ?, net_salary = ?,
        payment_status = ?, payment_date = ?, payment_mode = ?, transaction_ref = ?, notes = ?
       WHERE id = ?`,
      [
        basic, allow, bon, ded, net,
        nextStatus, pDate, pMode, body.transactionRef ?? existing.transaction_ref, body.notes ?? existing.notes,
        id,
      ]
    );

    // Optional: log salary disbursement to company_expenses when transitioning to paid
    if (existing.payment_status !== 'paid' && nextStatus === 'paid' && body.logToExpenses) {
      await pool.execute(
        `INSERT INTO company_expenses (expense_type, amount, expense_date, payment_mode, vendor, purpose, notes, created_by)
         VALUES ('Salary', ?, ?, ?, ?, ?, ?, ?)`,
        [
          net,
          pDate,
          pMode,
          `${existing.first_name} ${existing.last_name}`,
          `Salary for ${existing.month_year} - ${existing.first_name} ${existing.last_name}`,
          body.transactionRef ? `Ref: ${body.transactionRef}` : null,
          authResult.user.id,
        ]
      );
    }

    await logActivity(authResult.user.id, 'update_payroll', 'payroll', id, `Updated payroll #${id} (${nextStatus})`, req);
    return NextResponse.json({ success: true, message: 'Payroll updated successfully' });
  } catch (error) {
    console.error('Update payroll error:', error);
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
    await pool.execute('DELETE FROM payroll_records WHERE id = ?', [id]);
    return NextResponse.json({ success: true, message: 'Payroll record deleted' });
  } catch (error) {
    console.error('Delete payroll error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
