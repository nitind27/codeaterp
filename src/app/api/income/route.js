import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { normalizePaymentMode, todayISO } from '../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../lib/logger.js';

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
    const incomeType = searchParams.get('type');
    const paymentMode = searchParams.get('payment_mode');

    let query = `
      SELECT i.*,
        CASE
          WHEN i.income_type = 'Student Fees' THEN (SELECT full_name FROM students WHERE id = i.source_id)
          WHEN i.income_type = 'Project' THEN (SELECT name FROM projects WHERE id = i.source_id)
          WHEN i.income_type = 'Intern Fees' THEN (
            SELECT CONCAT(e.first_name, ' ', e.last_name)
            FROM intern_fees inf JOIN employees e ON inf.employee_id = e.id
            WHERE inf.id = i.source_id
          )
          ELSE NULL
        END AS source_name
      FROM income i
      WHERE 1=1
    `;
    const params = [];

    if (dateFrom) { query += ' AND i.income_date >= ?'; params.push(dateFrom); }
    if (dateTo) { query += ' AND i.income_date <= ?'; params.push(dateTo); }
    if (incomeType) { query += ' AND i.income_type = ?'; params.push(incomeType); }
    if (paymentMode) { query += ' AND i.payment_mode = ?'; params.push(paymentMode); }

    query += ' ORDER BY i.income_date DESC, i.created_at DESC';
    const [rows] = await pool.execute(query, params);

    // Also pull historical intern fee_payments that might not have been mirrored into income yet
    const [internFeePayments] = await pool.execute(`
      SELECT COALESCE(SUM(amount), 0) AS total_intern_fees
      FROM fee_payments
    `);

    const totalFiltered = rows.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);

    return NextResponse.json({
      success: true,
      totalIncome: totalFiltered,
      legacyInternFeesTotal: parseFloat(internFeePayments[0]?.total_intern_fees || 0),
      incomes: rows.map((r) => ({
        id: r.id,
        incomeType: r.income_type,
        sourceId: r.source_id,
        sourceName: r.source_name || (r.income_type === 'Manual' ? 'Manual Entry' : 'Direct'),
        amount: parseFloat(r.amount || 0),
        incomeDate: r.income_date,
        paymentMode: r.payment_mode,
        category: r.category || '',
        description: r.description || '',
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error('Get income error:', error);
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

    const { amount, incomeDate, paymentMode = 'Bank', category, description } = await req.json();
    const amt = parseFloat(amount || 0);
    if (amt <= 0) {
      return NextResponse.json({ error: 'Valid positive amount is required' }, { status: 400 });
    }

    const mode = normalizePaymentMode(paymentMode);
    const dateVal = incomeDate || todayISO();

    const [res] = await pool.execute(
      `INSERT INTO income (income_type, source_id, amount, income_date, payment_mode, category, description, created_by)
       VALUES ('Manual', NULL, ?, ?, ?, ?, ?, ?)`,
      [amt, dateVal, mode, category || 'Other Income', description || null, authResult.user.id]
    );

    await logActivity(authResult.user.id, 'create_income', 'income', res.insertId, `Added manual income ₹${amt}`, req);
    return NextResponse.json({ success: true, id: res.insertId, message: 'Income recorded successfully' }, { status: 201 });
  } catch (error) {
    console.error('Create income error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
