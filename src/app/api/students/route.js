import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authenticate, authorize, hashPassword } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { generateReceiptNumber, normalizePaymentMode, todayISO } from '../../../../lib/financeHelpers.js';
import { logActivity } from '../../../../lib/logger.js';
import { generateEmployeeId } from '../../../../lib/utils.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authenticate(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { user } = authResult;
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('course_id');
    const status = searchParams.get('status');
    const paymentStatus = searchParams.get('payment_status');
    const search = searchParams.get('search');

    let query = `
      SELECT s.*, c.course_name, c.course_duration
      FROM students s
      LEFT JOIN courses c ON s.course_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Intern / Student only sees their own student record (matched by user_id or email)
    if (user.role === 'intern' || user.role === 'employee') {
      query += ' AND (s.user_id = ? OR s.email = ?)';
      params.push(user.id, user.email);
    }

    if (courseId) {
      query += ' AND s.course_id = ?';
      params.push(courseId);
    }
    if (status) {
      query += ' AND s.status = ?';
      params.push(status);
    }
    if (paymentStatus === 'paid') {
      query += ' AND s.pending_amount <= 0';
    } else if (paymentStatus === 'pending') {
      query += ' AND s.pending_amount > 0';
    }
    if (search) {
      const term = `%${search.trim()}%`;
      query += ' AND (s.full_name LIKE ? OR s.mobile_number LIKE ? OR s.email LIKE ? OR s.student_code LIKE ?)';
      params.push(term, term, term, term);
    }

    query += ' ORDER BY s.created_at DESC';
    const [students] = await pool.execute(query, params);

    const studentsWithPayments = await Promise.all(
      students.map(async (s) => {
        const [payments] = await pool.execute(
          `SELECT * FROM student_payments WHERE student_id = ? ORDER BY payment_date DESC, created_at DESC`,
          [s.id]
        );
        return {
          id: s.id,
          studentCode: s.student_code,
          fullName: s.full_name,
          mobileNumber: s.mobile_number,
          email: s.email,
          courseId: s.course_id,
          courseName: s.course_name || 'General / Custom',
          courseDuration: s.course_duration || '',
          userId: s.user_id,
          batchName: s.batch_name || '',
          totalFees: parseFloat(s.total_fees || 0),
          paidAmount: parseFloat(s.paid_amount || 0),
          pendingAmount: parseFloat(s.pending_amount || 0),
          paymentMode: s.payment_mode,
          joiningDate: s.joining_date,
          address: s.address || '',
          notes: s.notes || '',
          status: s.status,
          createdAt: s.created_at,
          payments: payments.map((p) => ({
            id: p.id,
            amount: parseFloat(p.amount),
            paymentMode: p.payment_mode,
            paymentDate: p.payment_date,
            transactionId: p.transaction_id || '',
            receiptNumber: p.receipt_number,
            notes: p.notes || '',
            createdAt: p.created_at,
          })),
        };
      })
    );

    return NextResponse.json({ success: true, students: studentsWithPayments });
  } catch (error) {
    console.error('Get students error:', error);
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

    const body = await req.json();
    const {
      fullName,
      mobileNumber,
      email,
      courseId,
      batchName,
      totalFees,
      initialPaid = 0,
      paymentMode = 'Cash',
      joiningDate,
      address,
      notes,
      status = 'active',
      createPortalAccount = false,
      portalPassword = '',
    } = body;

    if (!fullName || !mobileNumber) {
      return NextResponse.json({ error: 'Full name and mobile number are required' }, { status: 400 });
    }

    const total = Math.max(0, parseFloat(totalFees || 0));
    const paid = Math.max(0, parseFloat(initialPaid || 0));
    if (paid > total) {
      return NextResponse.json({ error: 'Initial paid amount cannot exceed total fees' }, { status: 400 });
    }
    const pending = total - paid;
    const mode = normalizePaymentMode(paymentMode);
    const joinDate = joiningDate || todayISO();
    const studentCode = `STU-${Date.now().toString().slice(-6)}`;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let linkedUserId = null;
      if (createPortalAccount && email) {
        const [existingUsers] = await conn.execute('SELECT id FROM users WHERE email = ?', [email.trim()]);
        if (existingUsers.length > 0) {
          linkedUserId = existingUsers[0].id;
        } else {
          const rawPass = portalPassword && portalPassword.length >= 6 ? portalPassword : String(mobileNumber).replace(/\D/g, '').slice(-6) || '123456';
          const hashed = await hashPassword(rawPass);
          const [uRes] = await conn.execute(
            `INSERT INTO users (email, password, portal_password, role, is_active) VALUES (?, ?, ?, 'intern', TRUE)`,
            [email.trim(), hashed, rawPass]
          );
          linkedUserId = uRes.insertId;
          const parts = fullName.trim().split(/\s+/);
          const firstName = parts[0] || fullName.trim();
          const lastName = parts.slice(1).join(' ') || '-';
          const empCode = generateEmployeeId();
          await conn.execute(
            `INSERT INTO employees (user_id, employee_id, first_name, last_name, phone, address, department, designation, joining_date, employment_type)
             VALUES (?, ?, ?, ?, ?, ?, 'Training', 'Student / Intern', ?, 'intern')`,
            [linkedUserId, empCode, firstName, lastName, mobileNumber.trim(), address || null, joinDate]
          );
        }
      }

      const [stuRes] = await conn.execute(
        `INSERT INTO students (student_code, full_name, mobile_number, email, course_id, user_id, batch_name, total_fees, paid_amount, pending_amount, payment_mode, joining_date, address, notes, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          studentCode,
          fullName.trim(),
          mobileNumber.trim(),
          email ? email.trim() : null,
          courseId || null,
          linkedUserId,
          batchName || null,
          total,
          paid,
          pending,
          mode,
          joinDate,
          address || null,
          notes || null,
          status || 'active',
          authResult.user.id,
        ]
      );
      const studentId = stuRes.insertId;

      if (paid > 0) {
        const receiptNumber = generateReceiptNumber('FEE');
        await conn.execute(
          `INSERT INTO student_payments (student_id, amount, payment_mode, payment_date, receipt_number, notes, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [studentId, paid, mode, joinDate, receiptNumber, 'Initial enrollment payment', authResult.user.id]
        );
        await conn.execute(
          `INSERT INTO income (income_type, source_id, amount, income_date, payment_mode, category, description, created_by)
           VALUES ('Student Fees', ?, ?, ?, ?, 'Course Enrollment', ?, ?)`,
          [studentId, paid, joinDate, mode, `Enrollment fees from ${fullName.trim()} (${receiptNumber})`, authResult.user.id]
        );
      }

      await conn.commit();
      await logActivity(authResult.user.id, 'create_student', 'student', studentId, `Enrolled student ${fullName.trim()}`, req);
      return NextResponse.json({ success: true, id: studentId, studentCode, message: 'Student enrolled successfully' }, { status: 201 });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Create student error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
