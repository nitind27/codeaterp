import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { normalizePaymentMode, todayISO } from '../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../lib/logger.js';

const VALID_TYPES = ['Personal', 'Office', 'Project', 'Salary', 'Software', 'Marketing', 'Other'];

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { searchParams } = new URL(req.url);
    const dateFrom = searchParams.get('date_from');
    const dateTo = searchParams.get('date_to');
    const expenseType = searchParams.get('type');

    let query = 'SELECT * FROM company_expenses WHERE 1=1';
    const params = [];

    if (dateFrom) { query += ' AND expense_date >= ?'; params.push(dateFrom); }
    if (dateTo) { query += ' AND expense_date <= ?'; params.push(dateTo); }
    if (expenseType) { query += ' AND expense_type = ?'; params.push(expenseType); }

    query += ' ORDER BY expense_date DESC, created_at DESC';
    const [rows] = await pool.execute(query, params);

    const totalAmount = rows.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);

    return NextResponse.json({
      success: true,
      totalAmount,
      expenses: rows.map((r) => ({
        id: r.id,
        expenseType: r.expense_type,
        amount: parseFloat(r.amount || 0),
        expenseDate: r.expense_date,
        paymentMode: r.payment_mode,
        vendor: r.vendor || '',
        purpose: r.purpose || '',
        notes: r.notes || '',
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error('Get company expenses error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { expenseType = 'Office', amount, expenseDate, paymentMode = 'UPI', vendor, purpose, notes } = await req.json();
    const amt = parseFloat(amount || 0);
    if (amt <= 0) {
      return NextResponse.json({ error: 'Valid positive amount is required' }, { status: 400 });
    }

    const typeVal = VALID_TYPES.includes(expenseType) ? expenseType : 'Other';
    const mode = normalizePaymentMode(paymentMode);
    const dateVal = expenseDate || todayISO();

    const [res] = await pool.execute(
      `INSERT INTO company_expenses (expense_type, amount, expense_date, payment_mode, vendor, purpose, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [typeVal, amt, dateVal, mode, vendor || null, purpose || null, notes || null, authResult.user.id]
    );

    await logActivity(authResult.user.id, 'create_company_expense', 'company_expense', res.insertId, `Added ${typeVal} expense ₹${amt}`, req);
    return NextResponse.json({ success: true, id: res.insertId, message: 'Expense recorded successfully' }, { status: 201 });
  } catch (error) {
    console.error('Create company expense error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
