import { NextResponse } from 'next/server';
import pool from '../../../../../../lib/db.js';
import { authorize } from '../../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../../lib/ensureSchema.js';
import { generateReceiptNumber, normalizePaymentMode, todayISO } from '../../../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../../../lib/logger.js';

export async function GET(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr', 'project_manager')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const [rows] = await pool.execute(
      `SELECT * FROM project_payments WHERE project_id = ? ORDER BY payment_date DESC, created_at DESC`,
      [id]
    );
    return NextResponse.json({
      success: true,
      payments: rows.map((p) => ({
        id: p.id,
        projectId: p.project_id,
        amount: parseFloat(p.amount),
        paymentDate: p.payment_date,
        paymentMode: p.payment_mode,
        milestone: p.milestone || '',
        transactionId: p.transaction_id || '',
        receiptNumber: p.receipt_number,
        notes: p.notes || '',
        createdAt: p.created_at,
      })),
    });
  } catch (error) {
    console.error('Get project payments error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const { amount, paymentDate, paymentMode = 'Bank', milestone, transactionId, notes } = await req.json();
    const payAmount = parseFloat(amount || 0);
    if (payAmount <= 0) {
      return NextResponse.json({ error: 'Valid positive payment amount is required' }, { status: 400 });
    }

    const [projRows] = await pool.execute('SELECT * FROM projects WHERE id = ?', [id]);
    if (projRows.length === 0) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const proj = projRows[0];
    const totalBudget = parseFloat(proj.budget || 0);
    const currentReceived = parseFloat(proj.received_amount || 0);
    const newReceived = currentReceived + payAmount;
    const newPending = Math.max(0, totalBudget - newReceived);
    const paymentStatus = totalBudget > 0 && newPending <= 0 ? 'Completed' : (newReceived > 0 ? 'Partial' : 'Pending');

    const mode = normalizePaymentMode(paymentMode);
    const pDate = paymentDate || todayISO();
    const receiptNumber = generateReceiptNumber('PRJ');

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [pRes] = await conn.execute(
        `INSERT INTO project_payments (project_id, amount, payment_date, payment_mode, milestone, transaction_id, receipt_number, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, payAmount, pDate, mode, milestone || null, transactionId || null, receiptNumber, notes || null, authResult.user.id]
      );

      await conn.execute(
        `UPDATE projects SET received_amount = ?, pending_amount = ?, payment_status = ? WHERE id = ?`,
        [newReceived, newPending, paymentStatus, id]
      );

      await conn.execute(
        `INSERT INTO income (income_type, source_id, amount, income_date, payment_mode, category, description, created_by)
         VALUES ('Project', ?, ?, ?, ?, ?, ?, ?)`,
        [id, payAmount, pDate, mode, milestone || 'Project Milestone', `Payment for ${proj.name} (${receiptNumber})${notes ? ' - ' + notes : ''}`, authResult.user.id]
      );

      await conn.commit();
      await logActivity(authResult.user.id, 'project_payment', 'project', id, `Recorded project payment ₹${payAmount} (${receiptNumber})`, req);
      return NextResponse.json({
        success: true,
        message: 'Project payment recorded successfully',
        payment: {
          id: pRes.insertId,
          amount: payAmount,
          paymentDate: pDate,
          paymentMode: mode,
          milestone: milestone || '',
          receiptNumber,
          receivedAmount: newReceived,
          pendingAmount: newPending,
          paymentStatus,
        },
      }, { status: 201 });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Add project payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
