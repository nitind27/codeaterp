import { NextResponse } from 'next/server';
import pool from '../../../../../../lib/db.js';
import { authorize } from '../../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../../lib/ensureSchema.js';
import { generateReceiptNumber, normalizePaymentMode, todayISO } from '../../../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../../../lib/logger.js';

export async function POST(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const { amount, paymentMode = 'Cash', paymentDate, transactionId, notes } = await req.json();
    const payAmount = parseFloat(amount || 0);
    if (payAmount <= 0) {
      return NextResponse.json({ error: 'Payment amount must be greater than 0' }, { status: 400 });
    }

    const [rows] = await pool.execute('SELECT * FROM students WHERE id = ?', [id]);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }
    const student = rows[0];
    const pending = parseFloat(student.pending_amount || 0);
    if (payAmount > pending + 0.01) {
      return NextResponse.json({ error: `Payment (${payAmount}) exceeds pending amount (${pending})` }, { status: 400 });
    }

    const mode = normalizePaymentMode(paymentMode);
    const pDate = paymentDate || todayISO();
    const receiptNumber = generateReceiptNumber('FEE');
    const newPaid = parseFloat(student.paid_amount || 0) + payAmount;
    const newPending = Math.max(0, parseFloat(student.total_fees || 0) - newPaid);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [pRes] = await conn.execute(
        `INSERT INTO student_payments (student_id, amount, payment_mode, payment_date, transaction_id, receipt_number, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, payAmount, mode, pDate, transactionId || null, receiptNumber, notes || null, authResult.user.id]
      );

      await conn.execute(
        `UPDATE students SET paid_amount = ?, pending_amount = ?, payment_mode = ? WHERE id = ?`,
        [newPaid, newPending, mode, id]
      );

      await conn.execute(
        `INSERT INTO income (income_type, source_id, amount, income_date, payment_mode, category, description, created_by)
         VALUES ('Student Fees', ?, ?, ?, ?, 'Installment', ?, ?)`,
        [id, payAmount, pDate, mode, `Fee payment from ${student.full_name} (${receiptNumber})${notes ? ' - ' + notes : ''}`, authResult.user.id]
      );

      await conn.commit();
      await logActivity(authResult.user.id, 'student_payment', 'student', id, `Recorded ₹${payAmount} payment (${receiptNumber})`, req);
      return NextResponse.json({
        success: true,
        message: 'Payment recorded successfully',
        payment: {
          id: pRes.insertId,
          amount: payAmount,
          paymentMode: mode,
          paymentDate: pDate,
          receiptNumber,
          paidAmount: newPaid,
          pendingAmount: newPending,
        },
      }, { status: 201 });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Add student payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
