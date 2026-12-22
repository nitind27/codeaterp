import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { logActivity } from '../../../../lib/logger.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const [rows] = await pool.execute(
      `SELECT id, doc_category, sub_type, title, person_name, contact_number, doc_date, content_html, stamps_json, meta_json, created_at, updated_at
       FROM letterhead_documents
       ORDER BY updated_at DESC, created_at DESC`
    );

    return NextResponse.json({
      success: true,
      documents: rows.map((r) => ({
        id: r.id,
        docCategory: r.doc_category,
        subType: r.sub_type,
        title: r.title,
        personName: r.person_name || '',
        contactNumber: r.contact_number || '',
        docDate: r.doc_date,
        contentHtml: r.content_html,
        stamps: r.stamps_json ? JSON.parse(r.stamps_json) : [],
        meta: r.meta_json ? JSON.parse(r.meta_json) : {},
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  } catch (error) {
    console.error('Get letterhead documents error:', error);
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

    const { docCategory, subType, title, personName, contactNumber, docDate, contentHtml, stamps, meta } = await req.json();
    if (!docCategory || !title || !contentHtml) {
      return NextResponse.json({ error: 'Category, title, and document content are required' }, { status: 400 });
    }

    const [res] = await pool.execute(
      `INSERT INTO letterhead_documents (doc_category, sub_type, title, person_name, contact_number, doc_date, content_html, stamps_json, meta_json, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        docCategory,
        subType || null,
        title.trim(),
        personName || null,
        contactNumber || null,
        docDate || null,
        contentHtml,
        stamps ? JSON.stringify(stamps) : null,
        meta ? JSON.stringify(meta) : null,
        authResult.user.id,
      ]
    );

    await logActivity(authResult.user.id, 'save_letterhead', 'letterhead', res.insertId, `Saved document ${title}`, req);
    return NextResponse.json({ success: true, id: res.insertId, message: 'Document saved to archive' }, { status: 201 });
  } catch (error) {
    console.error('Save letterhead error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
