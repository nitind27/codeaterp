'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import { Pager, usePageSlice } from '../../components/TableKit';
import toast from 'react-hot-toast';
import { downloadStudentFeeSlipPDF, formatINR, formatDateReadable } from '../../../lib/pdfReceipts';

export default function StudentsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [payFilter, setPayFilter] = useState('');

  // Modals
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [showPayModal, setShowPayModal] = useState(null);
  const [viewStudent, setViewStudent] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    courseId: '',
    batchName: '',
    totalFees: '',
    initialPaid: '0',
    paymentMode: 'Cash',
    joiningDate: new Date().toISOString().split('T')[0],
    address: '',
    notes: '',
    status: 'active',
    createPortalAccount: false,
    portalPassword: '',
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMode: 'Cash',
    paymentDate: new Date().toISOString().split('T')[0],
    transactionId: '',
    notes: '',
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    setUser(JSON.parse(u));
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('course_id')) setCourseFilter(sp.get('course_id'));
    }
    loadAll();
  }, []);

  const loadAll = async () => {
    try {
      const token = localStorage.getItem('token');
      const [sRes, cRes] = await Promise.all([
        fetch('/api/students', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/courses', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const [sData, cData] = await Promise.all([sRes.json(), cRes.json()]);
      if (sData.success) setStudents(sData.students || []);
      if (cData.success) setCourses(cData.courses || []);
    } catch {
      toast.error('Failed to load student records');
    } finally {
      setLoading(false);
    }
  };

  const canManage = user?.role === 'admin' || user?.role === 'hr';

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const q = search.trim().toLowerCase();
      const mSearch = !q || s.fullName.toLowerCase().includes(q) || s.mobileNumber.includes(q) || (s.email || '').toLowerCase().includes(q) || (s.studentCode || '').toLowerCase().includes(q);
      const mCourse = !courseFilter || String(s.courseId) === String(courseFilter);
      const mPay = !payFilter || (payFilter === 'paid' ? s.pendingAmount <= 0 : s.pendingAmount > 0);
      return mSearch && mCourse && mPay;
    });
  }, [students, search, courseFilter, payFilter]);

  const pager = usePageSlice(filtered, 10, `${search}|${courseFilter}|${payFilter}`);

  const openEnroll = () => {
    setEditingStudent(null);
    setForm({
      fullName: '', mobileNumber: '', email: '', courseId: '', batchName: '',
      totalFees: '', initialPaid: '0', paymentMode: 'Cash',
      joiningDate: new Date().toISOString().split('T')[0], address: '', notes: '',
      status: 'active', createPortalAccount: false, portalPassword: '',
    });
    setShowEnrollModal(true);
  };

  const openEdit = (s) => {
    setEditingStudent(s);
    setForm({
      fullName: s.fullName,
      mobileNumber: s.mobileNumber,
      email: s.email || '',
      courseId: s.courseId ? String(s.courseId) : '',
      batchName: s.batchName || '',
      totalFees: String(s.totalFees),
      initialPaid: String(s.paidAmount),
      paymentMode: s.paymentMode || 'Cash',
      joiningDate: s.joiningDate ? String(s.joiningDate).slice(0, 10) : '',
      address: s.address || '',
      notes: s.notes || '',
      status: s.status || 'active',
      createPortalAccount: false,
      portalPassword: '',
    });
    setShowEnrollModal(true);
  };

  const handleCourseSelect = (cid) => {
    const found = courses.find((c) => String(c.id) === String(cid));
    setForm((prev) => ({
      ...prev,
      courseId: cid,
      totalFees: found && !editingStudent ? String(found.coursePrice) : prev.totalFees,
    }));
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const url = editingStudent ? `/api/students/${editingStudent.id}` : '/api/students';
      const method = editingStudent ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setShowEnrollModal(false);
        loadAll();
      } else {
        toast.error(data.error || 'Failed to save student');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!showPayModal) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/students/${showPayModal.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payForm),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Payment recorded! Receipt ${data.payment.receiptNumber}`);
        setShowPayModal(null);
        await loadAll();
      } else {
        toast.error(data.error || 'Payment failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s) => {
    if (!confirm(`Delete student "${s.fullName}" and their payment history?`)) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/students/${s.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Student deleted');
        loadAll();
      } else {
        toast.error(data.error || 'Failed to delete');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const exportCSV = () => {
    const headers = ['Code', 'Name', 'Mobile', 'Email', 'Course', 'Total Fees', 'Paid', 'Pending', 'Joining Date', 'Status'];
    const lines = [headers.join(',')];
    filtered.forEach((s) => {
      lines.push([
        s.studentCode || s.id,
        `"${(s.fullName || '').replace(/"/g, '""')}"`,
        `"${s.mobileNumber}"`,
        `"${s.email || ''}"`,
        `"${s.courseName || ''}"`,
        s.totalFees,
        s.paidAmount,
        s.pendingAmount,
        String(s.joiningDate || '').slice(0, 10),
        s.status,
      ].join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codeat_students_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !user) return <LogoLoader />;

  const totalFeesAll = students.reduce((s, x) => s + x.totalFees, 0);
  const totalPaidAll = students.reduce((s, x) => s + x.paidAmount, 0);
  const totalPendingAll = students.reduce((s, x) => s + x.pendingAmount, 0);

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {canManage ? 'Students & Fee Slips' : 'My Course & Fee Receipts'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {canManage ? 'Manage course enrollments, installments, pending dues & printable PDF fee slips' : 'Track your enrolled course, installment history & download official fee slips'}
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <button onClick={exportCSV} className="btn-secondary text-xs">Export CSV</button>
              <button onClick={openEnroll} className="btn-primary text-xs">+ Enroll Student</button>
            </div>
          )}
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: canManage ? 'Total Students' : 'Enrollments', val: students.length, sub: `${students.filter((s) => s.pendingAmount <= 0).length} Fully Paid`, accent: 'from-cyan-500 to-blue-600' },
            { label: 'Total Agreed Fees', val: formatINR(totalFeesAll), sub: 'All enrollments', accent: 'from-indigo-500 to-purple-600' },
            { label: 'Total Collected', val: formatINR(totalPaidAll), sub: 'Auto-synced to Income', accent: 'from-emerald-500 to-teal-600' },
            { label: 'Pending Dues', val: formatINR(totalPendingAll), sub: `${students.filter((s) => s.pendingAmount > 0).length} Pending accounts`, accent: 'from-amber-500 to-rose-600' },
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
        {canManage && (
          <div className="erp-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student name, phone, email, ID..." className="input-field" />
            <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="input-field">
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.courseName}</option>)}
            </select>
            <select value={payFilter} onChange={(e) => setPayFilter(e.target.value)} className="input-field">
              <option value="">All Fee Status</option>
              <option value="paid">Fully Paid</option>
              <option value="pending">Pending Dues</option>
            </select>
          </div>
        )}

        {/* Table */}
        <div className="erp-card overflow-hidden">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course & Batch</th>
                  <th>Total Fees</th>
                  <th>Paid / Pending</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pager.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-slate-400">No student records found.</td>
                  </tr>
                ) : pager.rows.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <p className="font-bold">{s.fullName}</p>
                      <p className="text-xs text-slate-400">{s.mobileNumber}{s.email ? ` · ${s.email}` : ''}</p>
                    </td>
                    <td>
                      <p className="font-medium text-cyan-300">{s.courseName}</p>
                      {s.batchName && <p className="text-[11px] text-slate-400">Batch: {s.batchName}</p>}
                    </td>
                    <td className="font-mono font-semibold">{formatINR(s.totalFees)}</td>
                    <td>
                      <p className="font-mono text-emerald-400 text-xs font-semibold">Paid: {formatINR(s.paidAmount)}</p>
                      <p className={`font-mono text-xs font-semibold ${s.pendingAmount > 0 ? 'text-amber-400' : 'text-slate-500'}`}>
                        Due: {formatINR(s.pendingAmount)}
                      </p>
                    </td>
                    <td className="text-xs text-slate-400">{formatDateReadable(s.joiningDate)}</td>
                    <td>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        s.pendingAmount <= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                      }`}>
                        {s.pendingAmount <= 0 ? 'Paid' : 'Pending'}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        <button onClick={() => setViewStudent(s)} className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold transition">
                          Slips ({s.payments.length})
                        </button>
                        {canManage && s.pendingAmount > 0 && (
                          <button
                            onClick={() => {
                              setShowPayModal(s);
                              setPayForm({ amount: String(s.pendingAmount), paymentMode: 'UPI', paymentDate: new Date().toISOString().split('T')[0], transactionId: '', notes: '' });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-xs font-semibold transition"
                          >
                            + Pay
                          </button>
                        )}
                        {canManage && (
                          <>
                            <button onClick={() => openEdit(s)} className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 text-xs font-semibold">Edit</button>
                            <button onClick={() => handleDelete(s)} className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-xs font-semibold">Del</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pager} />
        </div>
      </div>

      {/* Enroll / Edit Modal */}
      {showEnrollModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="erp-card w-full max-w-2xl p-6 my-8 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">{editingStudent ? 'Edit Student' : 'Enroll New Student'}</h2>
              <button onClick={() => setShowEnrollModal(false)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Full Name *</label>
                  <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Mobile Number *</label>
                  <input required value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Course</label>
                  <select value={form.courseId} onChange={(e) => handleCourseSelect(e.target.value)} className="input-field">
                    <option value="">Select Course</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.courseName} ({formatINR(c.coursePrice)})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Total Fees (₹) *</label>
                  <input required type="number" min="0" value={form.totalFees} onChange={(e) => setForm({ ...form, totalFees: e.target.value })} className="input-field" />
                </div>
                {!editingStudent && (
                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Initial Paid (₹)</label>
                    <input type="number" min="0" value={form.initialPaid} onChange={(e) => setForm({ ...form, initialPaid: e.target.value })} className="input-field" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Payment Mode</label>
                  <select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="input-field">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank">Bank</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Joining Date</label>
                  <input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Batch Name</label>
                  <input value={form.batchName} onChange={(e) => setForm({ ...form, batchName: e.target.value })} className="input-field" placeholder="e.g. Morning-A" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-field">
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Address / Notes</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" />
              </div>

              {!editingStudent && form.email && (
                <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input type="checkbox" checked={form.createPortalAccount} onChange={(e) => setForm({ ...form, createPortalAccount: e.target.checked })} className="accent-cyan-500" />
                    Also create Student Portal login account (uses email above)
                  </label>
                  {form.createPortalAccount && (
                    <input
                      type="text"
                      value={form.portalPassword}
                      onChange={(e) => setForm({ ...form, portalPassword: e.target.value })}
                      placeholder="Portal password (default: last 6 digits of mobile)"
                      className="input-field text-xs"
                    />
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEnrollModal(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save Student'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Record Fee Payment</h2>
              <button onClick={() => setShowPayModal(null)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs mb-4 space-y-1">
              <p className="font-bold text-sm">{showPayModal.fullName}</p>
              <p className="text-slate-400">Pending Balance: <span className="text-amber-400 font-bold">{formatINR(showPayModal.pendingAmount)}</span></p>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Amount (₹) *</label>
                <input required type="number" step="0.01" min="1" max={showPayModal.pendingAmount} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="input-field" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Mode</label>
                  <select value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="input-field">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank">Bank</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Date</label>
                  <input required type="date" value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Transaction ID / Ref</label>
                <input value={payForm.transactionId} onChange={(e) => setPayForm({ ...payForm, transactionId: e.target.value })} className="input-field" placeholder="UPI / UTR / Ref #" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Notes</label>
                <input value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} className="input-field" placeholder="Installment #2, etc." />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPayModal(null)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save & Generate Slip'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment History & Fee Slips Drawer/Modal */}
      {viewStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-2xl p-6 animate-slideUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold">{viewStudent.fullName} — Fee Slips & Ledger</h2>
                <p className="text-xs text-slate-400">{viewStudent.courseName} · Code: {viewStudent.studentCode || `#${viewStudent.id}`}</p>
              </div>
              <button onClick={() => setViewStudent(null)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-xl bg-white/[0.04] p-3 text-center">
                <p className="text-[10px] uppercase text-slate-400">Total Fees</p>
                <p className="text-base font-bold mt-0.5">{formatINR(viewStudent.totalFees)}</p>
              </div>
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
                <p className="text-[10px] uppercase text-emerald-300">Paid</p>
                <p className="text-base font-bold text-emerald-400 mt-0.5">{formatINR(viewStudent.paidAmount)}</p>
              </div>
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-center">
                <p className="text-[10px] uppercase text-amber-300">Pending</p>
                <p className="text-base font-bold text-amber-400 mt-0.5">{formatINR(viewStudent.pendingAmount)}</p>
              </div>
            </div>

            {viewStudent.payments.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">No installment payments recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {viewStudent.payments.map((p) => (
                  <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                    <div>
                      <p className="font-mono text-xs font-bold text-cyan-300">{p.receiptNumber}</p>
                      <p className="text-sm font-bold mt-0.5">{formatINR(p.amount)} · <span className="text-xs font-normal text-slate-400">{p.paymentMode} on {formatDateReadable(p.paymentDate)}</span></p>
                      {p.notes && <p className="text-xs text-slate-400 mt-0.5">{p.notes}</p>}
                    </div>
                    <button
                      onClick={() => downloadStudentFeeSlipPDF({ student: viewStudent, payment: p })}
                      className="btn-primary text-xs py-2 px-3.5 flex-shrink-0"
                    >
                      ⬇ Download PDF Slip
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
