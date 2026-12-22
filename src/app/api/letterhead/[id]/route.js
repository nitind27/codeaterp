import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';

export async function DELETE(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    await pool.execute('DELETE FROM letterhead_documents WHERE id = ?', [id]);
    return NextResponse.json({ success: true, message: 'Document deleted' });
  } catch (error) {
    console.error('Delete letterhead error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
