'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import { Pager, usePageSlice } from '../../components/TableKit';
import toast from 'react-hot-toast';
import { formatINR, formatDateReadable } from '../../../lib/pdfReceipts';

export default function IncomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [incomes, setIncomes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    amount: '',
    incomeDate: new Date().toISOString().split('T')[0],
    paymentMode: 'Bank',
    category: 'Consulting / Service',
    description: '',
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    if (parsed.role !== 'admin' && parsed.role !== 'hr') { router.push('/dashboard'); return; }
    setUser(parsed);
    loadIncomes();
  }, []);

  const loadIncomes = async (df = dateFrom, dt = dateTo, tf = typeFilter) => {
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      if (df) params.set('date_from', df);
      if (dt) params.set('date_to', dt);
      if (tf) params.set('type', tf);
      const res = await fetch(`/api/income?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setIncomes(data.incomes || []);
      else toast.error(data.error || 'Failed to load income');
    } catch {
      toast.error('Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/income', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Manual income recorded');
        setShowAdd(false);
        setForm({ amount: '', incomeDate: new Date().toISOString().split('T')[0], paymentMode: 'Bank', category: 'Consulting / Service', description: '' });
        loadIncomes();
      } else toast.error(data.error || 'Failed to add income');
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this manual income entry?')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/income/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) { toast.success('Deleted'); loadIncomes(); }
      else toast.error(data.error || 'Cannot delete');
    } catch {
      toast.error('Error');
    }
  };

  const pager = usePageSlice(incomes, 12, `${dateFrom}|${dateTo}|${typeFilter}|${incomes.length}`);

  if (loading || !user) return <LogoLoader />;

  const totalAll = incomes.reduce((s, r) => s + r.amount, 0);
  const studentSum = incomes.filter((r) => r.incomeType === 'Student Fees').reduce((s, r) => s + r.amount, 0);
  const projectSum = incomes.filter((r) => r.incomeType === 'Project').reduce((s, r) => s + r.amount, 0);
  const manualSum = incomes.filter((r) => r.incomeType === 'Manual' || r.incomeType === 'Intern Fees').reduce((s, r) => s + r.amount, 0);

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Income Ledger</h1>
            <p className="text-sm text-slate-400 mt-1">Auto-synced revenue from Student Fees, Intern Fees, Client Projects & Manual Entries</p>
          </div>
          <button onClick={() => setShowAdd(true)} className="btn-primary text-xs self-start">+ Add Manual Income</button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Filtered Income', val: formatINR(totalAll), accent: 'from-emerald-500 to-teal-600' },
            { label: 'Student Fees', val: formatINR(studentSum), accent: 'from-cyan-500 to-blue-600' },
            { label: 'Project Milestones', val: formatINR(projectSum), accent: 'from-indigo-500 to-purple-600' },
            { label: 'Intern & Manual', val: formatINR(manualSum), accent: 'from-amber-500 to-orange-600' },
          ].map((k) => (
            <div key={k.label} className="erp-card p-5 card-hover">
              <div className={`w-9 h-1.5 rounded-full bg-gradient-to-r ${k.accent} mb-3`} />
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
              <p className="text-2xl font-extrabold mt-1">{k.val}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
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
            <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">Income Source</label>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-field">
              <option value="">All Sources</option>
              <option value="Student Fees">Student Fees</option>
              <option value="Intern Fees">Intern Fees</option>
              <option value="Project">Project</option>
              <option value="Manual">Manual</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button onClick={() => loadIncomes(dateFrom, dateTo, typeFilter)} className="btn-primary flex-1 text-xs">Apply</button>
            <button onClick={() => { setDateFrom(''); setDateTo(''); setTypeFilter(''); loadIncomes('', '', ''); }} className="btn-secondary text-xs">Reset</button>
          </div>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Source</th>
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Description</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pager.rows.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-10 text-slate-400">No income entries found for selected filters.</td></tr>
                ) : pager.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="text-xs text-slate-300">{formatDateReadable(r.incomeDate)}</td>
                    <td>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        r.incomeType === 'Student Fees' ? 'bg-cyan-500/15 text-cyan-300' :
                        r.incomeType === 'Project' ? 'bg-indigo-500/15 text-indigo-300' :
                        r.incomeType === 'Intern Fees' ? 'bg-amber-500/15 text-amber-300' :
                        'bg-emerald-500/15 text-emerald-300'
                      }`}>
                        {r.incomeType}
                      </span>
                    </td>
                    <td className="font-semibold">{r.sourceName}</td>
                    <td className="font-mono font-bold text-emerald-400">+ {formatINR(r.amount)}</td>
                    <td className="text-xs">{r.paymentMode}</td>
                    <td className="text-xs text-slate-400 max-w-xs truncate">{r.description || '—'}</td>
                    <td className="text-right">
                      {r.incomeType === 'Manual' ? (
                        <button onClick={() => handleDelete(r.id)} className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-xs font-semibold">Delete</button>
                      ) : (
                        <span className="text-[11px] text-slate-500">Auto-synced</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pager} />
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Add Manual Income</h2>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Amount (₹) *</label>
                <input required type="number" step="0.01" min="1" placeholder="e.g. 15000" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-field" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Date *</label>
                  <input required type="date" value={form.incomeDate} onChange={(e) => setForm({ ...form, incomeDate: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Payment Mode</label>
                  <select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="input-field">
                    <option value="Bank">Bank</option>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Category</label>
                <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field" placeholder="Consulting, Maintenance, Domain/Hosting..." />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save Income'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
