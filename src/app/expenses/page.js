'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import { Pager, usePageSlice } from '../../components/TableKit';
import toast from 'react-hot-toast';
import { formatINR, formatDateReadable } from '../../../lib/pdfReceipts';

const EXPENSE_TYPES = ['Office', 'Personal', 'Project', 'Salary', 'Software', 'Marketing', 'Other'];

export default function ExpensesPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('company');
  const [companyExpenses, setCompanyExpenses] = useState([]);
  const [claims, setClaims] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Company Expense Modal
  const [showExpModal, setShowExpModal] = useState(false);
  const [editingExp, setEditingExp] = useState(null);
  const [saving, setSaving] = useState(false);
  const [expForm, setExpForm] = useState({
    expenseType: 'Office',
    amount: '',
    expenseDate: new Date().toISOString().split('T')[0],
    paymentMode: 'UPI',
    vendor: '',
    purpose: '',
    notes: '',
  });

  // Employee Claim Modal
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimForm, setClaimForm] = useState({
    title: '',
    description: '',
    category_id: '',
    amount: '',
    expense_date: new Date().toISOString().split('T')[0],
    merchant: '',
    notes: '',
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    setUser(parsed);
    if (parsed.role !== 'admin' && parsed.role !== 'hr') {
      setActiveTab('claims');
    }
    loadAll(parsed);
  }, []);

  const loadAll = async (uObj = user) => {
    try {
      const token = localStorage.getItem('token');
      const isPriv = uObj?.role === 'admin' || uObj?.role === 'hr';
      const reqs = [
        fetch('/api/expenses', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/expenses/categories', { headers: { Authorization: `Bearer ${token}` } }),
      ];
      if (isPriv) {
        const params = new URLSearchParams();
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (typeFilter) params.set('type', typeFilter);
        reqs.push(fetch(`/api/company-expenses?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` } }));
      }
      const resArr = await Promise.all(reqs);
      const dataArr = await Promise.all(resArr.map((r) => r.json()));
      setClaims(dataArr[0].expenses || []);
      setCategories(dataArr[1].categories || []);
      if (isPriv && dataArr[2]?.success) {
        setCompanyExpenses(dataArr[2].expenses || []);
      }
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  const canManage = user?.role === 'admin' || user?.role === 'hr';
  const pager = usePageSlice(companyExpenses, 12, `${dateFrom}|${dateTo}|${typeFilter}|${companyExpenses.length}`);

  const openAddExp = () => {
    setEditingExp(null);
    setExpForm({ expenseType: 'Office', amount: '', expenseDate: new Date().toISOString().split('T')[0], paymentMode: 'UPI', vendor: '', purpose: '', notes: '' });
    setShowExpModal(true);
  };

  const openEditExp = (x) => {
    setEditingExp(x);
    setExpForm({
      expenseType: x.expenseType,
      amount: String(x.amount),
      expenseDate: String(x.expenseDate || '').slice(0, 10),
      paymentMode: x.paymentMode || 'UPI',
      vendor: x.vendor || '',
      purpose: x.purpose || '',
      notes: x.notes || '',
    });
    setShowExpModal(true);
  };

  const handleSaveExp = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const url = editingExp ? `/api/company-expenses/${editingExp.id}` : '/api/company-expenses';
      const method = editingExp ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(expForm),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setShowExpModal(false);
        loadAll();
      } else toast.error(data.error || 'Failed');
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExp = async (id) => {
    if (!confirm('Delete this expense record?')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/company-expenses/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) { toast.success('Expense deleted'); loadAll(); }
    } catch {
      toast.error('Error deleting');
    }
  };

  const handleCreateClaim = async (e) => {
    e.preventDefault();
    if (!user?.employee?.id) { toast.error('Employee profile required'); return; }
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          employee_id: user.employee.id,
          title: claimForm.title,
          description: claimForm.description,
          total_amount: parseFloat(claimForm.amount || 0),
          status: 'submitted',
          notes: claimForm.notes,
          expense_items: [{
            category_id: claimForm.category_id || (categories[0]?.id || 1),
            description: claimForm.title,
            amount: parseFloat(claimForm.amount || 0),
            expense_date: claimForm.expense_date,
            merchant: claimForm.merchant,
          }],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Expense claim submitted!');
        setShowClaimModal(false);
        loadAll();
      } else toast.error(data.error || 'Failed to submit claim');
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) return <LogoLoader />;

  const totalCompanyExp = companyExpenses.reduce((s, r) => s + r.amount, 0);
  const officeExp = companyExpenses.filter((r) => r.expenseType === 'Office').reduce((s, r) => s + r.amount, 0);
  const personalExp = companyExpenses.filter((r) => r.expenseType === 'Personal').reduce((s, r) => s + r.amount, 0);
  const projectSalaryExp = companyExpenses.filter((r) => ['Project', 'Salary', 'Software'].includes(r.expenseType)).reduce((s, r) => s + r.amount, 0);

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Expenses & Kharch Hub</h1>
            <p className="text-sm text-slate-400 mt-1">Track company expenses (Office, Personal, Project, Salary, Software) & staff reimbursement claims</p>
          </div>
          <div className="flex gap-2">
            {canManage && activeTab === 'company' && (
              <button onClick={openAddExp} className="btn-primary text-xs">+ Add Company Expense</button>
            )}
            {activeTab === 'claims' && (
              <button onClick={() => setShowClaimModal(true)} className="btn-primary text-xs">+ New Reimbursement Claim</button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-3">
          {canManage && (
            <button
              onClick={() => setActiveTab('company')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === 'company' ? 'bg-[#0f172a] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              Company Expenses ({companyExpenses.length})
            </button>
          )}
          <button
            onClick={() => setActiveTab('claims')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'claims' ? 'bg-[#0f172a] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
            }`}
          >
            Employee Claims ({claims.length})
          </button>
        </div>

        {activeTab === 'company' && canManage && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Filtered Expenses', val: formatINR(totalCompanyExp), accent: 'from-rose-500 to-orange-600' },
                { label: 'Office Expenses', val: formatINR(officeExp), accent: 'from-cyan-500 to-blue-600' },
                { label: 'Personal / Misc', val: formatINR(personalExp), accent: 'from-purple-500 to-pink-600' },
                { label: 'Project, Salary & SaaS', val: formatINR(projectSalaryExp), accent: 'from-amber-500 to-yellow-600' },
              ].map((k) => (
                <div key={k.label} className="erp-card p-5 card-hover">
                  <div className={`w-9 h-1.5 rounded-full bg-gradient-to-r ${k.accent} mb-3`} />
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
                  <p className="text-2xl font-extrabold mt-1">{k.val}</p>
                </div>
              ))}
            </div>

            <div className="erp-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">From Date</label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">To Date</label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">Type</label>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-field">
                  <option value="">All Types</option>
                  {EXPENSE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={() => loadAll()} className="btn-primary flex-1 text-xs">Filter</button>
                <button onClick={() => { setDateFrom(''); setDateTo(''); setTypeFilter(''); setTimeout(() => loadAll(), 0); }} className="btn-secondary text-xs">Reset</button>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Amount</th>
                      <th>Mode</th>
                      <th>Purpose / Vendor</th>
                      <th>Notes</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pager.rows.length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-10 text-slate-400">No company expenses recorded yet.</td></tr>
                    ) : pager.rows.map((x) => (
                      <tr key={x.id}>
                        <td className="text-xs">{formatDateReadable(x.expenseDate)}</td>
                        <td>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300">{x.expenseType}</span>
                        </td>
                        <td className="font-mono font-bold text-rose-400">- {formatINR(x.amount)}</td>
                        <td className="text-xs">{x.paymentMode}</td>
                        <td>
                          <p className="font-medium">{x.purpose || '—'}</p>
                          {x.vendor && <p className="text-[11px] text-slate-400">Vendor: {x.vendor}</p>}
                        </td>
                        <td className="text-xs text-slate-400 max-w-xs truncate">{x.notes || '—'}</td>
                        <td className="text-right space-x-1.5">
                          <button onClick={() => openEditExp(x)} className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 text-xs font-semibold">Edit</button>
                          <button onClick={() => handleDeleteExp(x.id)} className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-semibold">Del</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager {...pager} />
            </div>
          </>
        )}

        {activeTab === 'claims' && (
          <div className="erp-card p-6">
            {claims.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-lg font-bold">No Expense Claims Yet</p>
                <p className="text-sm text-slate-400 mt-1">Staff can submit reimbursement claims for travel, meals, or equipment.</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {claims.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{c.title}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          c.status === 'approved' || c.status === 'paid' ? 'bg-emerald-500/15 text-emerald-300' :
                          c.status === 'rejected' ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'
                        }`}>
                          {c.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{c.first_name} {c.last_name} · {c.department || 'Staff'}</p>
                    </div>
                    <p className="font-mono text-lg font-extrabold text-cyan-300">{formatINR(c.total_amount)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Company Expense Modal */}
      {showExpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">{editingExp ? 'Edit Expense' : 'Add Company Expense'}</h2>
              <button onClick={() => setShowExpModal(false)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <form onSubmit={handleSaveExp} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Type</label>
                  <select value={expForm.expenseType} onChange={(e) => setExpForm({ ...expForm, expenseType: e.target.value })} className="input-field">
                    {EXPENSE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Amount (₹) *</label>
                  <input required type="number" step="0.01" min="1" placeholder="e.g. 1500" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="input-field" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Date *</label>
                  <input required type="date" value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Mode</label>
                  <select value={expForm.paymentMode} onChange={(e) => setExpForm({ ...expForm, paymentMode: e.target.value })} className="input-field">
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Purpose *</label>
                <input required value={expForm.purpose} onChange={(e) => setExpForm({ ...expForm, purpose: e.target.value })} className="input-field" placeholder="Office rent, internet, AWS bill, snacks..." />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Vendor / Payee</label>
                <input value={expForm.vendor} onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Notes</label>
                <textarea rows={2} value={expForm.notes} onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })} className="input-field" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowExpModal(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save Expense'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Claim Modal */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Submit Expense Claim</h2>
              <button onClick={() => setShowClaimModal(false)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <form onSubmit={handleCreateClaim} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Claim Title *</label>
                <input required value={claimForm.title} onChange={(e) => setClaimForm({ ...claimForm, title: e.target.value })} className="input-field" placeholder="Client visit travel, office supplies..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Amount (₹) *</label>
                  <input required type="number" step="0.01" min="1" value={claimForm.amount} onChange={(e) => setClaimForm({ ...claimForm, amount: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Date *</label>
                  <input required type="date" value={claimForm.expense_date} onChange={(e) => setClaimForm({ ...claimForm, expense_date: e.target.value })} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Category</label>
                <select value={claimForm.category_id} onChange={(e) => setClaimForm({ ...claimForm, category_id: e.target.value })} className="input-field">
                  {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Merchant / Notes</label>
                <input value={claimForm.merchant} onChange={(e) => setClaimForm({ ...claimForm, merchant: e.target.value })} className="input-field" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowClaimModal(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Submitting...' : 'Submit Claim'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
