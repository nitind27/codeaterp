import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authenticate } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { todayISO } from '../../../../../lib/financeHelpers.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authenticate(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { user } = authResult;
    const today = todayISO();
    const [curYear, curMonthNum] = today.slice(0, 7).split('-').map(Number);

    if (user.role === 'admin' || user.role === 'hr') {
      const [
        [empRes],
        [attTodayRes],
        [leavePendRes],
        [projRes],
        [stuRes],
        [internFeeRes],
        [incAllRes],
        [incTodayRes],
        [incMonthRes],
        [expAllRes],
        [expMonthRes],
        [walletRes],
        [recentStudents],
        [recentProjects],
        [recentLeads],
      ] = await Promise.all([
        pool.execute(`SELECT COUNT(*) AS total FROM employees e JOIN users u ON e.user_id = u.id WHERE u.is_active = TRUE`),
        pool.execute(`SELECT COUNT(*) AS total FROM attendance WHERE date = ? AND status IN ('present','late','half_day')`, [today]),
        pool.execute(`SELECT COUNT(*) AS total FROM leave_applications WHERE status = 'pending'`),
        pool.execute(`SELECT COUNT(*) AS total, SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active_count FROM projects`),
        pool.execute(`SELECT COUNT(*) AS total, COALESCE(SUM(pending_amount), 0) AS pending_fees, SUM(CASE WHEN pending_amount <= 0 THEN 1 ELSE 0 END) AS paid_count, SUM(CASE WHEN pending_amount > 0 THEN 1 ELSE 0 END) AS unpaid_count FROM students WHERE status = 'active'`),
        pool.execute(`SELECT COALESCE(SUM(remaining_amount), 0) AS pending_intern_fees FROM intern_fees`),
        pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM income`),
        pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM income WHERE income_date = ?`, [today]),
        pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM income WHERE YEAR(income_date) = ? AND MONTH(income_date) = ?`, [curYear, curMonthNum]),
        pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM company_expenses`),
        pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM company_expenses WHERE YEAR(expense_date) = ? AND MONTH(expense_date) = ?`, [curYear, curMonthNum]),
        pool.execute(`SELECT COALESCE(SUM(CASE WHEN transaction_type='Added' THEN amount ELSE -amount END), 0) AS balance FROM wallet_transactions`),
        pool.execute(`SELECT s.*, c.course_name FROM students s LEFT JOIN courses c ON s.course_id = c.id ORDER BY s.created_at DESC LIMIT 6`),
        pool.execute(`SELECT * FROM projects ORDER BY created_at DESC LIMIT 6`),
        pool.execute(`SELECT * FROM crm_leads ORDER BY created_at DESC LIMIT 5`),
      ]);

      // 6-month income vs expense chart
      const chartData = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setDate(1);
        d.setMonth(d.getMonth() - i);
        const yNum = d.getFullYear();
        const mNum = d.getMonth() + 1;
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        const [mInc] = await pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM income WHERE YEAR(income_date) = ? AND MONTH(income_date) = ?`, [yNum, mNum]);
        const [mExp] = await pool.execute(`SELECT COALESCE(SUM(amount), 0) AS total FROM company_expenses WHERE YEAR(expense_date) = ? AND MONTH(expense_date) = ?`, [yNum, mNum]);
        chartData.push({
          month: label,
          income: parseFloat(mInc[0]?.total || 0),
          expense: parseFloat(mExp[0]?.total || 0),
        });
      }

      const pendingStudentFees = parseFloat(stuRes[0]?.pending_fees || 0);
      const pendingInternFees = parseFloat(internFeeRes[0]?.pending_intern_fees || 0);

      return NextResponse.json({
        success: true,
        role: user.role,
        stats: {
          totalEmployees: Number(empRes[0]?.total || 0),
          presentToday: Number(attTodayRes[0]?.total || 0),
          pendingLeaves: Number(leavePendRes[0]?.total || 0),
          totalProjects: Number(projRes[0]?.total || 0),
          activeProjects: Number(projRes[0]?.active_count || 0),
          totalStudents: Number(stuRes[0]?.total || 0),
          paidStudents: Number(stuRes[0]?.paid_count || 0),
          unpaidStudents: Number(stuRes[0]?.unpaid_count || 0),
          pendingFees: pendingStudentFees + pendingInternFees,
          totalIncome: parseFloat(incAllRes[0]?.total || 0),
          todayIncome: parseFloat(incTodayRes[0]?.total || 0),
          monthlyIncome: parseFloat(incMonthRes[0]?.total || 0),
          totalExpenses: parseFloat(expAllRes[0]?.total || 0),
          monthlyExpenses: parseFloat(expMonthRes[0]?.total || 0),
          walletBalance: parseFloat(walletRes[0]?.balance || 0),
        },
        chartData,
        recentStudents: recentStudents.map((s) => ({
          id: s.id,
          fullName: s.full_name,
          courseName: s.course_name || 'General',
          totalFees: parseFloat(s.total_fees || 0),
          pendingAmount: parseFloat(s.pending_amount || 0),
        })),
        recentProjects: recentProjects.map((p) => ({
          id: p.id,
          name: p.name,
          clientName: p.client_name || 'Internal',
          budget: parseFloat(p.budget || 0),
          paymentStatus: p.payment_status || 'Pending',
          status: p.status,
        })),
        recentLeads: recentLeads.map((l) => ({
          id: l.id,
          name: l.name,
          leadType: l.lead_type,
          stage: l.stage,
          expectedValue: parseFloat(l.expected_value || 0),
        })),
      });
    }

    // Non-admin overview (Employee, Intern / Student, Project Manager)
    const [emp] = await pool.execute('SELECT id, first_name, last_name, department, designation FROM employees WHERE user_id = ?', [user.id]);
    const empId = emp[0]?.id || null;

    let myPayslipsCount = 0;
    let todayAttendance = null;
    let myStats = {
      attendanceThisMonth: 0,
      totalHoursThisMonth: 0,
      myTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      pendingTasks: 0,
      pendingLeaves: 0,
      approvedLeaves: 0,
      pendingRequests: 0,
      achievementsPoints: 0,
    };
    let myInternFees = null;
    let recentTasks = [];
    let recentRequests = [];
    let pmStats = { activeProjects: 0, totalTasks: 0, pendingTasks: 0, completedTasks: 0 };

    if (empId) {
      const [
        [ps],
        [todayAttRows],
        [monthAttRows],
        [taskCounts],
        [recentTaskRows],
        [leaveCounts],
        [reqCounts],
        [recentReqRows],
        [achRows],
        [internFeeRows],
      ] = await Promise.all([
        pool.execute('SELECT COUNT(*) AS cnt FROM payroll_records WHERE employee_id = ?', [empId]),
        pool.execute('SELECT * FROM attendance WHERE employee_id = ? AND date = ? LIMIT 1', [empId, today]),
        pool.execute(
          `SELECT COUNT(*) AS cnt, COALESCE(SUM(total_hours), 0) AS hrs
           FROM attendance
           WHERE employee_id = ? AND YEAR(date) = ? AND MONTH(date) = ? AND status IN ('present','late','half_day')`,
          [empId, curYear, curMonthNum]
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN status IN ('done','completed') THEN 1 ELSE 0 END) AS completed,
             SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress,
             SUM(CASE WHEN status IN ('todo','pending','review') THEN 1 ELSE 0 END) AS pending
           FROM tasks WHERE assigned_to = ?`,
          [empId]
        ),
        pool.execute(
          `SELECT t.id, t.title, t.status, t.priority, t.due_date, p.name AS project_name
           FROM tasks t LEFT JOIN projects p ON t.project_id = p.id
           WHERE t.assigned_to = ?
           ORDER BY FIELD(t.status,'in_progress','todo','pending','review','done','completed'), t.due_date ASC, t.created_at DESC
           LIMIT 5`,
          [empId]
        ),
        pool.execute(
          `SELECT
             SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
             SUM(CASE WHEN status = 'approved' AND YEAR(start_date) = ? THEN 1 ELSE 0 END) AS approved
           FROM leave_applications WHERE employee_id = ?`,
          [curYear, empId]
        ),
        pool.execute(`SELECT COUNT(*) AS pending FROM portal_requests WHERE employee_id = ? AND status = 'pending'`, [empId]),
        pool.execute(`SELECT id, request_type AS type, subject, status, admin_note, created_at FROM portal_requests WHERE employee_id = ? ORDER BY created_at DESC LIMIT 4`, [empId]),
        pool.execute(`SELECT COALESCE(SUM(points), 0) AS pts FROM achievements WHERE employee_id = ?`, [empId]),
        pool.execute(
          `SELECT \`if\`.*, (SELECT COUNT(*) FROM fee_payments fp WHERE fp.intern_fees_id = \`if\`.id) AS payment_count
           FROM intern_fees \`if\` WHERE \`if\`.employee_id = ? ORDER BY \`if\`.updated_at DESC LIMIT 1`,
          [empId]
        ),
      ]);

      myPayslipsCount = Number(ps[0]?.cnt || 0);
      if (todayAttRows[0]) {
        todayAttendance = {
          id: todayAttRows[0].id,
          clockIn: todayAttRows[0].clock_in,
          clockOut: todayAttRows[0].clock_out,
          totalHours: todayAttRows[0].total_hours ? parseFloat(todayAttRows[0].total_hours) : null,
          status: todayAttRows[0].status,
          notes: todayAttRows[0].notes,
        };
      }
      myStats = {
        attendanceThisMonth: Number(monthAttRows[0]?.cnt || 0),
        totalHoursThisMonth: parseFloat(monthAttRows[0]?.hrs || 0),
        myTasks: Number(taskCounts[0]?.total || 0),
        completedTasks: Number(taskCounts[0]?.completed || 0),
        inProgressTasks: Number(taskCounts[0]?.in_progress || 0),
        pendingTasks: Number(taskCounts[0]?.pending || 0),
        pendingLeaves: Number(leaveCounts[0]?.pending || 0),
        approvedLeaves: Number(leaveCounts[0]?.approved || 0),
        pendingRequests: Number(reqCounts[0]?.pending || 0),
        achievementsPoints: Number(achRows[0]?.pts || 0),
      };
      recentTasks = recentTaskRows.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.due_date,
        projectName: t.project_name || 'Internal',
      }));
      recentRequests = recentReqRows.map((r) => ({
        id: r.id,
        type: r.type,
        subject: r.subject,
        status: r.status,
        adminNote: r.admin_note,
        createdAt: r.created_at,
      }));
      if (internFeeRows[0]) {
        const f = internFeeRows[0];
        myInternFees = {
          id: f.id,
          totalFees: parseFloat(f.total_fees || 0),
          paidAmount: parseFloat(f.paid_amount || 0),
          remainingAmount: parseFloat(f.remaining_amount || 0),
          paymentCount: Number(f.payment_count || 0),
          periodStart: f.period_start,
          periodEnd: f.period_end,
          notes: f.notes,
        };
      }

      if (user.role === 'project_manager') {
        const [[pmProj], [pmTsk]] = await Promise.all([
          pool.execute(`SELECT SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active_count FROM projects WHERE manager_id = ?`, [empId]),
          pool.execute(
            `SELECT COUNT(*) AS total,
                    SUM(CASE WHEN status IN ('done','completed') THEN 1 ELSE 0 END) AS completed,
                    SUM(CASE WHEN status NOT IN ('done','completed','cancelled') THEN 1 ELSE 0 END) AS pending
             FROM tasks WHERE project_id IN (SELECT id FROM projects WHERE manager_id = ?)`,
            [empId]
          ),
        ]);
        pmStats = {
          activeProjects: Number(pmProj[0]?.active_count || 0),
          totalTasks: Number(pmTsk[0]?.total || 0),
          pendingTasks: Number(pmTsk[0]?.pending || 0),
          completedTasks: Number(pmTsk[0]?.completed || 0),
        };
      }
    }

    const [holidayRows] = await pool.execute(
      `SELECT id, title, start_date, end_date, total_days, is_optional
       FROM holidays WHERE end_date >= ? ORDER BY start_date ASC LIMIT 4`,
      [today]
    );
    const upcomingHolidays = holidayRows.map((h) => ({
      id: h.id,
      title: h.title,
      startDate: h.start_date,
      endDate: h.end_date,
      totalDays: Number(h.total_days || 1),
      isOptional: !!h.is_optional,
    }));

    const [stu] = await pool.execute(
      `SELECT s.*, c.course_name FROM students s LEFT JOIN courses c ON s.course_id = c.id WHERE s.user_id = ? OR s.email = ?`,
      [user.id, user.email]
    );
    const myStudentRecords = stu.map((s) => ({
      id: s.id,
      fullName: s.full_name,
      courseName: s.course_name || 'Course',
      totalFees: parseFloat(s.total_fees || 0),
      paidAmount: parseFloat(s.paid_amount || 0),
      pendingAmount: parseFloat(s.pending_amount || 0),
    }));

    // Smart dynamic reminders for employee / intern
    const reminders = [];
    if (!todayAttendance?.clockIn) {
      reminders.push({
        href: '/attendance',
        text: 'You have not clocked in yet today — tap to mark Geo-Attendance',
        tone: 'bg-sky-50 border-sky-200 text-sky-900',
      });
    } else if (!todayAttendance?.clockOut) {
      reminders.push({
        href: '/attendance',
        text: `Shift active since ${String(todayAttendance.clockIn).slice(0, 5)} — remember to Clock Out before leaving`,
        tone: 'bg-emerald-50 border-emerald-200 text-emerald-900',
      });
    }
    if (myInternFees && myInternFees.remainingAmount > 0) {
      reminders.push({
        href: '/fees',
        text: `Intern fee balance due: Rs. ${myInternFees.remainingAmount.toLocaleString('en-IN')} — view receipts & schedule`,
        tone: 'bg-amber-50 border-amber-200 text-amber-900',
      });
    }
    if (myStats.pendingTasks + myStats.inProgressTasks > 0) {
      reminders.push({
        href: '/tasks',
        text: `${myStats.pendingTasks + myStats.inProgressTasks} active task(s) assigned — update status or submit work`,
        tone: 'bg-indigo-50 border-indigo-200 text-indigo-900',
      });
    }
    if (upcomingHolidays.length > 0 && reminders.length < 3) {
      reminders.push({
        href: '/holidays',
        text: `Next holiday: ${upcomingHolidays[0].title} (${new Date(upcomingHolidays[0].startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })})`,
        tone: 'bg-teal-50 border-teal-200 text-teal-900',
      });
    }

    return NextResponse.json({
      success: true,
      role: user.role,
      myPayslipsCount,
      myStudentRecords,
      myInternFees,
      todayAttendance,
      myStats,
      pmStats,
      recentTasks,
      recentRequests,
      upcomingHolidays,
      reminders: reminders.slice(0, 3),
    });
  } catch (error) {
    console.error('Dashboard overview error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
