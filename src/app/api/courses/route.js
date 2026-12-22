import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authenticate, authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { logActivity } from '../../../../lib/logger.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authenticate(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    let query = `
      SELECT c.*,
        (SELECT COUNT(*) FROM students s WHERE s.course_id = c.id) AS student_count,
        (SELECT COALESCE(SUM(s.paid_amount), 0) FROM students s WHERE s.course_id = c.id) AS collected_revenue
      FROM courses c
      WHERE 1=1
    `;
    const params = [];
    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }
    query += ' ORDER BY c.created_at DESC';

    const [rows] = await pool.execute(query, params);
    return NextResponse.json({
      success: true,
      courses: rows.map((r) => ({
        id: r.id,
        courseName: r.course_name,
        coursePrice: parseFloat(r.course_price || 0),
        courseDuration: r.course_duration,
        description: r.description || '',
        syllabus: r.syllabus || '',
        status: r.status,
        studentCount: Number(r.student_count || 0),
        collectedRevenue: parseFloat(r.collected_revenue || 0),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  } catch (error) {
    console.error('Get courses error:', error);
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

    const { courseName, coursePrice, courseDuration, description, syllabus, status } = await req.json();
    if (!courseName || coursePrice === undefined || !courseDuration) {
      return NextResponse.json({ error: 'Course name, price, and duration are required' }, { status: 400 });
    }

    const [res] = await pool.execute(
      `INSERT INTO courses (course_name, course_price, course_duration, description, syllabus, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [courseName.trim(), parseFloat(coursePrice), courseDuration.trim(), description || null, syllabus || null, status === 'inactive' ? 'inactive' : 'active']
    );

    await logActivity(authResult.user.id, 'create_course', 'course', res.insertId, `Created course ${courseName}`, req);
    return NextResponse.json({ success: true, id: res.insertId, message: 'Course created successfully' }, { status: 201 });
  } catch (error) {
    console.error('Create course error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
