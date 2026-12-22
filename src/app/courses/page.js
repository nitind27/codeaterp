'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';
import { formatINR } from '../../../lib/pdfReceipts';

export default function CoursesPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    courseName: '',
    coursePrice: '',
    courseDuration: '',
    description: '',
    syllabus: '',
    status: 'active',
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    setUser(parsed);
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/courses', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setCourses(data.courses || []);
      else toast.error(data.error || 'Failed to load courses');
    } catch {
      toast.error('Network error loading courses');
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ courseName: '', coursePrice: '', courseDuration: '', description: '', syllabus: '', status: 'active' });
    setShowModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      courseName: c.courseName,
      coursePrice: String(c.coursePrice),
      courseDuration: c.courseDuration,
      description: c.description || '',
      syllabus: c.syllabus || '',
      status: c.status,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const url = editing ? `/api/courses/${editing.id}` : '/api/courses';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setShowModal(false);
        loadCourses();
      } else {
        toast.error(data.error || 'Failed to save course');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c) => {
    if (!confirm(`Delete course "${c.courseName}"?`)) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/courses/${c.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Course deleted');
        loadCourses();
      } else {
        toast.error(data.error || 'Cannot delete course');
      }
    } catch {
      toast.error('Error deleting course');
    }
  };

  if (loading || !user) return <LogoLoader />;
  const canManage = user.role === 'admin' || user.role === 'hr';

  const filtered = courses.filter((c) => {
    const matchSearch = !search || c.courseName.toLowerCase().includes(search.toLowerCase()) || c.description.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalStudents = courses.reduce((s, c) => s + (c.studentCount || 0), 0);
  const totalRevenue = courses.reduce((s, c) => s + (c.collectedRevenue || 0), 0);
  const activeCount = courses.filter((c) => c.status === 'active').length;

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Academy & Courses</h1>
            <p className="text-sm text-slate-400 mt-1">Manage training programs, fee structures, syllabi & enrollments</p>
          </div>
          {canManage && (
            <button onClick={openAdd} className="btn-primary text-sm flex items-center gap-2 self-start">
              <span>+ Add New Course</span>
            </button>
          )}
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Courses', val: courses.length, sub: `${activeCount} Active`, accent: 'from-cyan-500 to-blue-600' },
            { label: 'Enrolled Students', val: totalStudents, sub: 'Across all courses', accent: 'from-emerald-500 to-teal-600' },
            { label: 'Course Revenue', val: formatINR(totalRevenue), sub: 'Collected fees', accent: 'from-indigo-500 to-purple-600' },
            { label: 'Avg. Fee', val: formatINR(courses.length ? courses.reduce((s, c) => s + c.coursePrice, 0) / courses.length : 0), sub: 'Per program', accent: 'from-amber-500 to-orange-600' },
          ].map((k) => (
            <div key={k.label} className="erp-card p-5 card-hover">
              <div className={`w-9 h-1.5 rounded-full bg-gradient-to-r ${k.accent} mb-3`} />
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
              <p className="text-2xl font-extrabold mt-1">{k.val}</p>
              <p className="text-[11px] text-slate-400 mt-1">{k.sub}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="erp-card p-4 flex flex-col sm:flex-row gap-3">
          <div className="flex-1 min-w-0">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses by name or topic..."
              className="input-field w-full"
            />
          </div>
          <div className="sm:w-48 shrink-0">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-full">
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Course Cards Grid */}
        {filtered.length === 0 ? (
          <div className="erp-card p-12 text-center">
            <p className="text-lg font-bold">No courses found</p>
            <p className="text-sm text-slate-400 mt-1">Add a course or adjust your filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((c) => (
              <div key={c.id} className="erp-card p-6 card-hover flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                      c.status === 'active' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-slate-500/15 text-slate-400 border border-slate-500/30'
                    }`}>
                      {c.status}
                    </span>
                    <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      {c.courseDuration}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold mt-3">{c.courseName}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{c.description || 'No description provided.'}</p>

                  <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white/[0.03] p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase">Fee</p>
                      <p className="text-sm font-bold text-cyan-300 mt-0.5">{formatINR(c.coursePrice)}</p>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase">Students</p>
                      <p className="text-sm font-bold mt-0.5">{c.studentCount}</p>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase">Collected</p>
                      <p className="text-sm font-bold text-emerald-400 mt-0.5">{formatINR(c.collectedRevenue)}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => router.push(`/students?course_id=${c.id}`)}
                    className="btn-secondary flex-1 text-xs py-2 px-3 whitespace-nowrap"
                  >
                    View Students ({c.studentCount})
                  </button>
                  {canManage && (
                    <>
                      <button onClick={() => openEdit(c)} className="px-3 py-2 rounded-xl bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 text-xs font-semibold whitespace-nowrap transition">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(c)} className="px-3 py-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-xs font-semibold whitespace-nowrap transition">
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Course Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-lg p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">{editing ? 'Edit Course' : 'Add New Course'}</h2>
              <button type="button" onClick={() => setShowModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 text-xl font-bold transition">&times;</button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Course Name *</label>
                <input required value={form.courseName} onChange={(e) => setForm({ ...form, courseName: e.target.value })} className="input-field" placeholder="e.g. Full Stack Web Development" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Course Price (₹) *</label>
                  <input required type="number" min="0" step="1" value={form.coursePrice} onChange={(e) => setForm({ ...form, coursePrice: e.target.value })} className="input-field" placeholder="45000" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Duration *</label>
                  <input required value={form.courseDuration} onChange={(e) => setForm({ ...form, courseDuration: e.target.value })} className="input-field" placeholder="e.g. 6 Months" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" placeholder="Topics, stack, project outcomes..." />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Syllabus Highlights</label>
                <textarea rows={2} value={form.syllabus} onChange={(e) => setForm({ ...form, syllabus: e.target.value })} className="input-field" placeholder="Module 1, Module 2..." />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-field">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save Course'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
