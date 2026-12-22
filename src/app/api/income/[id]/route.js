import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { logActivity } from '../../../../../lib/logger.js';

export async function DELETE(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const [rows] = await pool.execute('SELECT income_type FROM income WHERE id = ?', [id]);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Income record not found' }, { status: 404 });
    }
    if (rows[0].income_type !== 'Manual') {
      return NextResponse.json({ error: 'Auto-synced fee/project income cannot be deleted directly here.' }, { status: 400 });
    }

    await pool.execute('DELETE FROM income WHERE id = ?', [id]);
    await logActivity(authResult.user.id, 'delete_income', 'income', id, `Deleted manual income #${id}`, req);
    return NextResponse.json({ success: true, message: 'Income record deleted' });
  } catch (error) {
    console.error('Delete income error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
