import { NextResponse } from 'next/server';
import pool from '../../../../lib/db.js';
import { authorize } from '../../../../lib/auth.js';
import { ensureSchema } from '../../../../lib/ensureSchema.js';
import { logActivity } from '../../../../lib/logger.js';

export async function GET(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr', 'project_manager')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { searchParams } = new URL(req.url);
    const stage = searchParams.get('stage');
    const leadType = searchParams.get('lead_type');

    let query = `
      SELECT l.*, e.first_name AS assigned_first, e.last_name AS assigned_last
      FROM crm_leads l
      LEFT JOIN employees e ON l.assigned_to = e.id
      WHERE 1=1
    `;
    const params = [];
    if (stage) { query += ' AND l.stage = ?'; params.push(stage); }
    if (leadType) { query += ' AND l.lead_type = ?'; params.push(leadType); }

    query += ' ORDER BY l.updated_at DESC, l.created_at DESC';
    const [rows] = await pool.execute(query, params);

    return NextResponse.json({
      success: true,
      leads: rows.map((r) => ({
        id: r.id,
        leadType: r.lead_type,
        name: r.name,
        companyOrCollege: r.company_or_college || '',
        phone: r.phone || '',
        email: r.email || '',
        source: r.source || 'Website',
        stage: r.stage,
        expectedValue: parseFloat(r.expected_value || 0),
        followUpDate: r.follow_up_date,
        notes: r.notes || '',
        assignedTo: r.assigned_to,
        assignedName: r.assigned_first ? `${r.assigned_first} ${r.assigned_last}` : '',
        convertedId: r.converted_id,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error('Get leads error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await ensureSchema();
    const authResult = await authorize('admin', 'hr', 'project_manager')(req);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error, sessionExpired: authResult.sessionExpired || false }, { status: authResult.status });
    }

    const { leadType = 'Project', name, companyOrCollege, phone, email, source = 'Website', stage = 'new', expectedValue = 0, followUpDate, notes, assignedTo } = await req.json();
    if (!name) {
      return NextResponse.json({ error: 'Lead name is required' }, { status: 400 });
    }

    const [res] = await pool.execute(
      `INSERT INTO crm_leads (lead_type, name, company_or_college, phone, email, source, stage, expected_value, follow_up_date, notes, assigned_to, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        leadType,
        name.trim(),
        companyOrCollege || null,
        phone || null,
        email || null,
        source || 'Website',
        stage || 'new',
        parseFloat(expectedValue || 0),
        followUpDate || null,
        notes || null,
        assignedTo || null,
        authResult.user.id,
      ]
    );

    await logActivity(authResult.user.id, 'create_lead', 'lead', res.insertId, `Created lead ${name}`, req);
    return NextResponse.json({ success: true, id: res.insertId, message: 'Lead created successfully' }, { status: 201 });
  } catch (error) {
    console.error('Create lead error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
