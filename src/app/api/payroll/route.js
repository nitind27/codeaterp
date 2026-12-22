import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authenticate, authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { todayISO } from '../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../lib/logger.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authenticate(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { user } = authResult;
    const { searchParams } = new URL(req.url);
    const monthYear = searchParams.get('month_year');

    let query = `
      SELECT p.*, e.first_name, e.last_name, e.employee_id AS emp_code, e.designation, e.department, u.email, u.role
      FROM payroll_records p
      JOIN employees e ON p.employee_id = e.id
      JOIN users u ON e.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (user.role !== 'admin' && user.role !== 'hr') {
      const [emp] = await pool.execute('SELECT id FROM employees WHERE user_id = ?', [user.id]);
      if (emp.length === 0) return NextResponse.json({ success: true, records: [] });
      query += ' AND p.employee_id = ?';
      params.push(emp[0].id);
    }

    if (monthYear) {
      query += ' AND p.month_year = ?';
      params.push(monthYear);
    }

    query += ' ORDER BY p.month_year DESC, e.first_name ASC';
    const [rows] = await pool.execute(query, params);

    return NextResponse.json({
      success: true,
      records: rows.map((r) => ({
        id: r.id,
        employeeId: r.employee_id,
        employeeName: `${r.first_name} ${r.last_name}`,
        empCode: r.emp_code,
        designation: r.designation || '',
        department: r.department || '',
        email: r.email,
        role: r.role,
        monthYear: r.month_year,
        basicSalary: parseFloat(r.basic_salary || 0),
        allowances: parseFloat(r.allowances || 0),
        bonus: parseFloat(r.bonus || 0),
        deductions: parseFloat(r.deductions || 0),
        netSalary: parseFloat(r.net_salary || 0),
        workingDays: Number(r.working_days || 26),
        presentDays: parseFloat(r.present_days || 0),
        leaveDays: parseFloat(r.leave_days || 0),
        paymentStatus: r.payment_status,
        paymentDate: r.payment_date,
        paymentMode: r.payment_mode,
        transactionRef: r.transaction_ref || '',
        notes: r.notes || '',
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error('Get payroll error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Generate or upsert payroll for an employee or all salaried employees for a month
export async function POST(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const body = await req.json();
    const monthYear = body.monthYear || todayISO().slice(0, 7);

    if (body.mode === 'generate_all') {
      const [staff] = await pool.execute(`
        SELECT e.id, e.salary, u.role
        FROM employees e
        JOIN users u ON e.user_id = u.id
        WHERE u.is_active = TRUE AND u.role IN ('employee', 'project_manager', 'hr', 'admin')
      `);

      let created = 0;
      for (const emp of staff) {
        const basic = parseFloat(emp.salary || 0);
        if (basic <= 0) continue;

        const [yNum, mNum] = monthYear.split('-').map(Number);
        const [att] = await pool.execute(
          `SELECT COUNT(*) AS present_cnt FROM attendance WHERE employee_id = ? AND YEAR(date) = ? AND MONTH(date) = ? AND status IN ('present','late','half_day')`,
          [emp.id, yNum, mNum]
        );
        const [leaves] = await pool.execute(
          `SELECT COALESCE(SUM(total_days), 0) AS leave_cnt FROM leave_applications WHERE employee_id = ? AND status = 'approved' AND YEAR(start_date) = ? AND MONTH(start_date) = ?`,
          [emp.id, yNum, mNum]
        );
        const presentDays = Number(att[0]?.present_cnt || 0) || 26;
        const leaveDays = parseFloat(leaves[0]?.leave_cnt || 0);

        await pool.execute(
          `INSERT INTO payroll_records (employee_id, month_year, basic_salary, allowances, bonus, deductions, net_salary, working_days, present_days, leave_days, created_by)
           VALUES (?, ?, ?, 0, 0, 0, ?, 26, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             present_days = VALUES(present_days),
             leave_days = VALUES(leave_days)`,
          [emp.id, monthYear, basic, basic, presentDays, leaveDays, authResult.user.id]
        );
        created++;
      }

      await logActivity(authResult.user.id, 'generate_payroll', 'payroll', null, `Generated payroll for ${monthYear} (${created} staff)`, req);
      return NextResponse.json({ success: true, message: `Generated/updated payroll for ${created} salaried team members` });
    }

    const { employeeId, basicSalary = 0, allowances = 0, bonus = 0, deductions = 0, workingDays = 26, presentDays = 26, leaveDays = 0, notes } = body;
    if (!employeeId) {
      return NextResponse.json({ error: 'Employee ID is required' }, { status: 400 });
    }

    const basic = parseFloat(basicSalary || 0);
    const allow = parseFloat(allowances || 0);
    const bon = parseFloat(bonus || 0);
    const ded = parseFloat(deductions || 0);
    const net = Math.max(0, basic + allow + bon - ded);

    await pool.execute(
      `INSERT INTO payroll_records (employee_id, month_year, basic_salary, allowances, bonus, deductions, net_salary, working_days, present_days, leave_days, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         basic_salary = VALUES(basic_salary),
         allowances = VALUES(allowances),
         bonus = VALUES(bonus),
         deductions = VALUES(deductions),
         net_salary = VALUES(net_salary),
         working_days = VALUES(working_days),
         present_days = VALUES(present_days),
         leave_days = VALUES(leave_days),
         notes = VALUES(notes)`,
      [employeeId, monthYear, basic, allow, bon, ded, net, workingDays, presentDays, leaveDays, notes || null, authResult.user.id]
    );

    return NextResponse.json({ success: true, message: 'Payroll record saved' });
  } catch (error) {
    console.error('Payroll error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
