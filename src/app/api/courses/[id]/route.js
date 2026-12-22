import { NextResponse } from 'next/server';
import pool from '../../../../../lib/db.js';
import { authorize } from '../../../../../lib/auth.js';
import { ensureSchema } from '../../../../../lib/ensureSchema.js';
import { logActivity } from '../../../../../lib/logger.js';

export async function PUT(req, { params }) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { id } = await params;
    const { courseName, coursePrice, courseDuration, description, syllabus, status } = await req.json();

    await pool.execute(
      `UPDATE courses SET
        course_name = COALESCE(?, course_name),
        course_price = COALESCE(?, course_price),
        course_duration = COALESCE(?, course_duration),
        description = ?,
        syllabus = ?,
        status = COALESCE(?, status)
       WHERE id = ?`,
      [
        courseName ? courseName.trim() : null,
        coursePrice !== undefined ? parseFloat(coursePrice) : null,
        courseDuration ? courseDuration.trim() : null,
        description ?? null,
        syllabus ?? null,
        status || null,
        id,
      ]
    );

    await logActivity(authResult.user.id, 'update_course', 'course', id, `Updated course #${id}`, req);
    return NextResponse.json({ success: true, message: 'Course updated successfully' });
  } catch (error) {
    console.error('Update course error:', error);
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
    const [students] = await pool.execute('SELECT COUNT(*) as cnt FROM students WHERE course_id = ?', [id]);
    if (Number(students[0]?.cnt || 0) > 0) {
      return NextResponse.json({ error: 'Cannot delete a course with enrolled students. Mark it inactive instead.' }, { status: 400 });
    }

    await pool.execute('DELETE FROM courses WHERE id = ?', [id]);
    await logActivity(authResult.user.id, 'delete_course', 'course', id, `Deleted course #${id}`, req);
    return NextResponse.json({ success: true, message: 'Course deleted successfully' });
  } catch (error) {
    console.error('Delete course error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
