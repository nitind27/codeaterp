import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { normalizePaymentMode } from '../../../../../lib/financeHelpers.js';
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
    const [existingRows] = await pool.execute('SELECT * FROM students WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }
    const existing = existingRows[0];

    const newTotal = body.totalFees !== undefined ? Math.max(0, parseFloat(body.totalFees)) : parseFloat(existing.total_fees);
    const paid = parseFloat(existing.paid_amount || 0);
    const newPending = Math.max(0, newTotal - paid);

    await pool.execute(
      `UPDATE students SET
        full_name = COALESCE(?, full_name),
        mobile_number = COALESCE(?, mobile_number),
        email = ?,
        course_id = ?,
        batch_name = ?,
        total_fees = ?,
        pending_amount = ?,
        payment_mode = COALESCE(?, payment_mode),
        joining_date = COALESCE(?, joining_date),
        address = ?,
        notes = ?,
        status = COALESCE(?, status)
       WHERE id = ?`,
      [
        body.fullName ? body.fullName.trim() : null,
        body.mobileNumber ? body.mobileNumber.trim() : null,
        body.email !== undefined ? (body.email || null) : existing.email,
        body.courseId !== undefined ? (body.courseId || null) : existing.course_id,
        body.batchName !== undefined ? (body.batchName || null) : existing.batch_name,
        newTotal,
        newPending,
        body.paymentMode ? normalizePaymentMode(body.paymentMode) : null,
        body.joiningDate || null,
        body.address !== undefined ? (body.address || null) : existing.address,
        body.notes !== undefined ? (body.notes || null) : existing.notes,
        body.status || null,
        id,
      ]
    );

    await logActivity(authResult.user.id, 'update_student', 'student', id, `Updated student #${id}`, req);
    return NextResponse.json({ success: true, message: 'Student updated successfully' });
  } catch (error) {
    console.error('Update student error:', error);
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
    await pool.execute('DELETE FROM student_payments WHERE student_id = ?', [id]);
    await pool.execute('DELETE FROM students WHERE id = ?', [id]);
    await logActivity(authResult.user.id, 'delete_student', 'student', id, `Deleted student #${id}`, req);
    return NextResponse.json({ success: true, message: 'Student deleted successfully' });
  } catch (error) {
    console.error('Delete student error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
