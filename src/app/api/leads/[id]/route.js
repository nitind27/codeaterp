import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { todayISO } from '../../../../../lib/financeHelpers.js';

export async function PUT(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr', 'project_manager')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const body = await req.json();

    // Support 1-click conversion to Student
    if (body.action === 'convert_student') {
      const [rows] = await pool.execute('SELECT * FROM crm_leads WHERE id = ?', [id]);
      if (rows.length === 0) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      const lead = rows[0];
      const stuCode = `STU-${Date.now().toString().slice(-6)}`;
      const total = parseFloat(body.totalFees || lead.expected_value || 0);
      const [sRes] = await pool.execute(
        `INSERT INTO students (student_code, full_name, mobile_number, email, course_id, total_fees, paid_amount, pending_amount, payment_mode, joining_date, notes, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'Cash', ?, ?, 'active', ?)`,
        [stuCode, lead.name, lead.phone || 'N/A', lead.email || null, body.courseId || null, total, total, todayISO(), lead.notes || null, authResult.user.id]
      );
      await pool.execute(`UPDATE crm_leads SET stage = 'won', converted_id = ? WHERE id = ?`, [sRes.insertId, id]);
      return NextResponse.json({ success: true, studentId: sRes.insertId, message: 'Lead converted to enrolled Student!' });
    }

    await pool.execute(
      `UPDATE crm_leads SET
        lead_type = COALESCE(?, lead_type),
        name = COALESCE(?, name),
        company_or_college = ?,
        phone = ?,
        email = ?,
        source = COALESCE(?, source),
        stage = COALESCE(?, stage),
        expected_value = COALESCE(?, expected_value),
        follow_up_date = ?,
        notes = ?,
        assigned_to = ?
       WHERE id = ?`,
      [
        body.leadType || null,
        body.name ? body.name.trim() : null,
        body.companyOrCollege ?? null,
        body.phone ?? null,
        body.email ?? null,
        body.source || null,
        body.stage || null,
        body.expectedValue !== undefined ? parseFloat(body.expectedValue) : null,
        body.followUpDate || null,
        body.notes ?? null,
        body.assignedTo || null,
        id,
      ]
    );

    return NextResponse.json({ success: true, message: 'Lead updated successfully' });
  } catch (error) {
    console.error('Update lead error:', error);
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
    await pool.execute('DELETE FROM crm_leads WHERE id = ?', [id]);
    return NextResponse.json({ success: true, message: 'Lead deleted' });
  } catch (error) {
    console.error('Delete lead error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
