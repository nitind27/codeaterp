'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';
import { downloadPayslipPDF, formatINR, formatDateReadable } from '../../../lib/pdfReceipts';

export default function PayrollPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthYear, setMonthYear] = useState(new Date().toISOString().slice(0, 7));
  const [generating, setGenerating] = useState(false);
  const [editRec, setEditRec] = useState(null);
  const [payRec, setPayRec] = useState(null);
  const [logToExpenses, setLogToExpenses] = useState(true);
  const [txRef, setTxRef] = useState('');
  const [payMode, setPayMode] = useState('Bank');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    setUser(parsed);
    loadPayroll(monthYear, parsed);
  }, []);

  const loadPayroll = async (ym = monthYear, uObj = user) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/payroll?month_year=${encodeURIComponent(ym)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setRecords(data.records || []);
      if (uObj?.role === 'admin' || uObj?.role === 'hr') {
        const eRes = await fetch('/api/employees', { headers: { Authorization: `Bearer ${token}` } });
        const eData = await eRes.json();
        if (eData.success) setEmployees(eData.employees || []);
      }
    } catch {
      toast.error('Failed to load payroll');
    } finally {
      setLoading(false);
    }
  };

  const canManage = user?.role === 'admin' || user?.role === 'hr';

  const handleGenerateAll = async () => {
    setGenerating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mode: 'generate_all', monthYear }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        loadPayroll(monthYear);
      } else toast.error(data.error || 'Failed');
    } catch {
      toast.error('Network error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/payroll/${editRec.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          basicSalary: editRec.basicSalary,
          allowances: editRec.allowances,
          bonus: editRec.bonus,
          deductions: editRec.deductions,
          notes: editRec.notes,
        }),
      });
      const data = await res.json();
      if (data.success) { toast.success('Updated'); setEditRec(null); loadPayroll(monthYear); }
      else toast.error(data.error || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/payroll/${payRec.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          paymentStatus: 'paid',
          paymentMode: payMode,
          transactionRef: txRef,
          logToExpenses,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Marked as Paid!');
        setPayRec(null);
        setTxRef('');
        loadPayroll(monthYear);
      } else toast.error(data.error || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) return <LogoLoader />;

  const totalPayroll = records.reduce((s, r) => s + r.netSalary, 0);
  const paidPayroll = records.filter((r) => r.paymentStatus === 'paid').reduce((s, r) => s + r.netSalary, 0);

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {canManage ? 'Payroll & Salary Slips' : 'My Salary Slips'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">Monthly salary generation, attendance sync, disbursement & official PDF payslips</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={monthYear}
              onChange={(e) => { setMonthYear(e.target.value); loadPayroll(e.target.value); }}
              className="input-field w-44 text-xs"
            />
            {canManage && (
              <button onClick={handleGenerateAll} disabled={generating} className="btn-primary text-xs">
                {generating ? 'Generating...' : '⚡ Generate Monthly Payroll'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Records ({monthYear})</p>
            <p className="text-2xl font-extrabold mt-1">{records.length}</p>
          </div>
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Total Net Payroll</p>
            <p className="text-2xl font-extrabold text-cyan-300 mt-1">{formatINR(totalPayroll)}</p>
          </div>
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Disbursed</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">{formatINR(paidPayroll)}</p>
          </div>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Attendance</th>
                  <th>Basic</th>
                  <th>Allow / Bonus</th>
                  <th>Deductions</th>
                  <th>Net Salary</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-slate-400">
                      {canManage ? 'No payroll generated for this month. Click "Generate Monthly Payroll" above (staff must have Salary set in Employees).' : 'No payslips available for this month.'}
                    </td>
                  </tr>
                ) : records.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <p className="font-bold">{r.employeeName}</p>
                      <p className="text-xs text-slate-400">{r.empCode} · {r.designation || r.role}</p>
                    </td>
                    <td className="text-xs">{r.presentDays}/{r.workingDays} days</td>
                    <td className="font-mono text-xs">{formatINR(r.basicSalary)}</td>
                    <td className="font-mono text-xs text-emerald-400">+{formatINR(r.allowances + r.bonus)}</td>
                    <td className="font-mono text-xs text-rose-400">-{formatINR(r.deductions)}</td>
                    <td className="font-mono font-bold text-cyan-300">{formatINR(r.netSalary)}</td>
                    <td>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        r.paymentStatus === 'paid' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                      }`}>
                        {r.paymentStatus}
                      </span>
                    </td>
                    <td className="text-right space-x-1.5">
                      <button onClick={() => downloadPayslipPDF(r)} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold">
                        ⬇ Payslip PDF
                      </button>
                      {canManage && r.paymentStatus !== 'paid' && (
                        <>
                          <button onClick={() => setEditRec({ ...r })} className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 text-xs font-semibold">Edit</button>
                          <button onClick={() => setPayRec(r)} className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-semibold">Pay</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6">
            <h2 className="text-lg font-bold mb-3">Adjust Salary — {editRec.employeeName}</h2>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Basic Salary</label>
                  <input type="number" value={editRec.basicSalary} onChange={(e) => setEditRec({ ...editRec, basicSalary: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Allowances</label>
                  <input type="number" value={editRec.allowances} onChange={(e) => setEditRec({ ...editRec, allowances: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Bonus</label>
                  <input type="number" value={editRec.bonus} onChange={(e) => setEditRec({ ...editRec, bonus: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Deductions</label>
                  <input type="number" value={editRec.deductions} onChange={(e) => setEditRec({ ...editRec, deductions: e.target.value })} className="input-field" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditRec(null)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Modal */}
      {payRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-md p-6">
            <h2 className="text-lg font-bold mb-2">Disburse Salary</h2>
            <p className="text-sm text-slate-400 mb-4">{payRec.employeeName} · Net: <span className="text-cyan-300 font-bold">{formatINR(payRec.netSalary)}</span></p>
            <form onSubmit={handleMarkPaid} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Payment Mode</label>
                <select value={payMode} onChange={(e) => setPayMode(e.target.value)} className="input-field">
                  <option value="Bank">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Transaction Ref</label>
                <input value={txRef} onChange={(e) => setTxRef(e.target.value)} className="input-field" placeholder="UTR / NEFT / Ref #" />
              </div>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={logToExpenses} onChange={(e) => setLogToExpenses(e.target.checked)} className="accent-cyan-500" />
                Also record this salary payout in Company Expenses
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPayRec(null)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">Confirm & Mark Paid</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
