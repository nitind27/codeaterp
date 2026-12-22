import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authenticate, authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';

export async function PUT(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status });
    }

    const { id } = await params;
    const { status, adminNote } = await req.json();
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    await pool.execute(
      'UPDATE portal_requests SET status = ?, admin_note = ?, updated_at = NOW() WHERE id = ?',
      [status, adminNote || null, id]
    );

    return NextResponse.json({ success: true, message: 'Request updated' });
  } catch (error) {
    console.error('Update request error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authenticate(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status });
    }

    const { user } = authResult;
    const { id } = await params;
    const [rows] = await pool.execute('SELECT * FROM portal_requests WHERE id = ?', [id]);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    const reqRow = rows[0];
    if (user.role !== 'admin' && user.role !== 'hr') {
      const [emp] = await pool.execute('SELECT id FROM employees WHERE user_id = ?', [user.id]);
      if (!emp[0] || emp[0].id !== reqRow.employee_id) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }
      if (reqRow.status !== 'pending') {
        return NextResponse.json({ error: 'Only pending requests can be cancelled' }, { status: 400 });
      }
    }

    await pool.execute('DELETE FROM portal_requests WHERE id = ?', [id]);
    return NextResponse.json({ success: true, message: 'Request removed' });
  } catch (error) {
    console.error('Delete request error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
