import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { todayISO } from '../../../../../lib/financeHelpers.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr', 'project_manager')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { searchParams } = new URL(req.url);
    const today = todayISO();
    const monthStart = `${today.slice(0, 7)}-01`;
    const dateFrom = searchParams.get('date_from') || monthStart;
    const dateTo = searchParams.get('date_to') || today;

    const [incRows] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM income WHERE income_date BETWEEN ? AND ?`,
      [dateFrom, dateTo]
    );
    const [internPayRows] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM fee_payments WHERE payment_date BETWEEN ? AND ?`,
      [dateFrom, dateTo]
    );
    const [expRows] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM company_expenses WHERE expense_date BETWEEN ? AND ?`,
      [dateFrom, dateTo]
    );
    const [claimExpRows] = await pool.execute(
      `SELECT COALESCE(SUM(total_amount), 0) AS total FROM expense_claims WHERE status IN ('approved','paid') AND DATE(created_at) BETWEEN ? AND ?`,
      [dateFrom, dateTo]
    );

    const [incByType] = await pool.execute(
      `SELECT income_type, COALESCE(SUM(amount), 0) AS total FROM income WHERE income_date BETWEEN ? AND ? GROUP BY income_type`,
      [dateFrom, dateTo]
    );
    const [expByType] = await pool.execute(
      `SELECT expense_type, COALESCE(SUM(amount), 0) AS total FROM company_expenses WHERE expense_date BETWEEN ? AND ? GROUP BY expense_type`,
      [dateFrom, dateTo]
    );

    // 6-month series
    const monthlySeries = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const yNum = d.getFullYear();
      const mNum = d.getMonth() + 1;
      const ym = `${yNum}-${String(mNum).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const [mInc] = await pool.execute(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM income WHERE YEAR(income_date) = ? AND MONTH(income_date) = ?`,
        [yNum, mNum]
      );
      const [mExp] = await pool.execute(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM company_expenses WHERE YEAR(expense_date) = ? AND MONTH(expense_date) = ?`,
        [yNum, mNum]
      );
      monthlySeries.push({
        month: label,
        ym,
        income: parseFloat(mInc[0]?.total || 0),
        expense: parseFloat(mExp[0]?.total || 0),
      });
    }

    const [studentStats] = await pool.execute(`
      SELECT
        COUNT(*) AS total_students,
        SUM(CASE WHEN pending_amount <= 0 THEN 1 ELSE 0 END) AS paid_students,
        SUM(CASE WHEN pending_amount > 0 THEN 1 ELSE 0 END) AS pending_students,
        COALESCE(SUM(total_fees), 0) AS total_fees,
        COALESCE(SUM(paid_amount), 0) AS paid_fees,
        COALESCE(SUM(pending_amount), 0) AS pending_fees
      FROM students
    `);

    const [internStats] = await pool.execute(`
      SELECT
        COUNT(*) AS total_intern_records,
        COALESCE(SUM(total_fees), 0) AS total_fees,
        COALESCE(SUM(paid_amount), 0) AS paid_fees,
        COALESCE(SUM(remaining_amount), 0) AS pending_fees
      FROM intern_fees
    `);

    const [projectStats] = await pool.execute(`
      SELECT
        COUNT(*) AS total_projects,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_projects,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_projects,
        COALESCE(SUM(budget), 0) AS total_budget,
        COALESCE(SUM(received_amount), 0) AS total_received,
        COALESCE(SUM(pending_amount), 0) AS total_pending
      FROM projects
    `);

    const [attSummary] = await pool.execute(
      `SELECT status, COUNT(*) AS cnt FROM attendance WHERE date BETWEEN ? AND ? GROUP BY status`,
      [dateFrom, dateTo]
    );

    const [leaveSummary] = await pool.execute(
      `SELECT status, COUNT(*) AS cnt FROM leave_applications WHERE start_date BETWEEN ? AND ? GROUP BY status`,
      [dateFrom, dateTo]
    );

    const [taskSummary] = await pool.execute(
      `SELECT status, COUNT(*) AS cnt FROM tasks GROUP BY status`
    );

    const incomeTotal = parseFloat(incRows[0]?.total || 0);
    const expenseTotal = parseFloat(expRows[0]?.total || 0) + parseFloat(claimExpRows[0]?.total || 0);

    return NextResponse.json({
      success: true,
      dateFrom,
      dateTo,
      financial: {
        totalIncome: incomeTotal,
        internFeePaymentsInRange: parseFloat(internPayRows[0]?.total || 0),
        totalExpenses: expenseTotal,
        netProfit: incomeTotal - expenseTotal,
        incomeByType: incByType.map((r) => ({ type: r.income_type, total: parseFloat(r.total) })),
        expenseByType: expByType.map((r) => ({ type: r.expense_type, total: parseFloat(r.total) })),
        monthlySeries,
      },
      students: studentStats[0],
      internFees: internStats[0],
      projects: projectStats[0],
      attendance: attSummary,
      leaves: leaveSummary,
      tasks: taskSummary,
    });
  } catch (error) {
    console.error('Reports summary error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
