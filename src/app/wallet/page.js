'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';
import { formatINR, formatDateReadable } from '../../../lib/pdfReceipts';

export default function WalletPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState({ totalAdded: 0, totalWithdrawn: 0, balance: 0 });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    transactionType: 'Added',
    amount: '',
    transactionDate: new Date().toISOString().split('T')[0],
    paymentMode: 'Cash',
    purpose: '',
    notes: '',
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    if (parsed.role !== 'admin') { router.push('/dashboard'); return; }
    setUser(parsed);
    loadWallet();
  }, []);

  const loadWallet = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/wallet', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary);
        setTransactions(data.transactions || []);
      }
    } catch {
      toast.error('Failed to load wallet');
    } finally {
      setLoading(false);
    }
  };

  const openModal = (type = 'Added', item = null) => {
    setEditing(item);
    setForm(item ? {
      transactionType: item.transactionType,
      amount: String(item.amount),
      transactionDate: String(item.transactionDate).slice(0, 10),
      paymentMode: item.paymentMode || 'Cash',
      purpose: item.purpose || '',
      notes: item.notes || '',
    } : {
      transactionType: type,
      amount: '',
      transactionDate: new Date().toISOString().split('T')[0],
      paymentMode: 'Cash',
      purpose: '',
      notes: '',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const url = editing ? `/api/wallet/${editing.id}` : '/api/wallet';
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
        loadWallet();
      } else toast.error(data.error || 'Failed');
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this wallet transaction?')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/wallet/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) { toast.success('Deleted'); loadWallet(); }
    } catch {
      toast.error('Error deleting');
    }
  };

  if (loading || !user) return <LogoLoader />;

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">My Wallet (Founder / Personal Money)</h1>
            <p className="text-sm text-slate-400 mt-1">Track personal capital invested into the company vs withdrawn (&ldquo;Jeb ke Paise&rdquo;)</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => openModal('Added')} className="btn-primary text-xs">+ Add Money</button>
            <button onClick={() => openModal('Withdrawn')} className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 text-xs font-semibold transition">
              - Withdraw Money
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="erp-card p-6 card-hover">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Added (Invested)</p>
            <p className="text-3xl font-extrabold text-emerald-400 mt-2">{formatINR(summary.totalAdded)}</p>
          </div>
          <div className="erp-card p-6 card-hover">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Withdrawn</p>
            <p className="text-3xl font-extrabold text-rose-400 mt-2">{formatINR(summary.totalWithdrawn)}</p>
          </div>
          <div className="erp-card p-6 card-hover border-cyan-500/30">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">Net Wallet Balance</p>
            <p className={`text-3xl font-extrabold mt-2 ${summary.balance >= 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
              {formatINR(summary.balance)}
            </p>
          </div>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Purpose</th>
                  <th>Notes</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-10 text-slate-400">No wallet transactions yet.</td></tr>
                ) : transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="text-xs">{formatDateReadable(t.transactionDate)}</td>
                    <td>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        t.transactionType === 'Added' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}>
                        {t.transactionType}
                      </span>
                    </td>
                    <td className={`font-mono font-bold ${t.transactionType === 'Added' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {t.transactionType === 'Added' ? '+' : '-'} {formatINR(t.amount)}
                    </td>
                    <td className="text-xs">{t.paymentMode}</td>
                    <td className="font-medium">{t.purpose || '—'}</td>
                    <td className="text-xs text-slate-400">{t.notes || '—'}</td>
                    <td className="text-right space-x-1.5">
                      <button onClick={() => openModal(t.transactionType, t)} className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 text-xs font-semibold">Edit</button>
                      <button onClick={() => handleDelete(t.id)} className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-semibold">Del</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">{editing ? 'Edit Transaction' : form.transactionType === 'Added' ? 'Add Money to Wallet' : 'Withdraw Money'}</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Type</label>
                  <select value={form.transactionType} onChange={(e) => setForm({ ...form, transactionType: e.target.value })} className="input-field">
                    <option value="Added">Added (Invested)</option>
                    <option value="Withdrawn">Withdrawn</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Amount (₹) *</label>
                  <input required type="number" step="0.01" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-field" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Date *</label>
                  <input required type="date" value={form.transactionDate} onChange={(e) => setForm({ ...form, transactionDate: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Mode</label>
                  <select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="input-field">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank">Bank</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Purpose</label>
                <input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="input-field" placeholder="What is this transaction for?" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Notes</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save Transaction'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
