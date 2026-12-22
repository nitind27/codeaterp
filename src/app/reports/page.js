'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';
import { formatINR } from '../../../lib/pdfReceipts';

export default function ReportsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    if (!['admin', 'hr', 'project_manager'].includes(parsed.role)) { router.push('/dashboard'); return; }
    setUser(parsed);
    loadSummary(dateFrom, dateTo);
  }, []);

  const loadSummary = async (df = dateFrom, dt = dateTo) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/reports/summary?date_from=${df}&date_to=${dt}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setSummary(data);
      else toast.error(data.error || 'Failed to load reports');
    } catch {
      toast.error('Network error');
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = async (endpoint, filename, mapper) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const csv = mapper(data);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${filename}`);
    } catch {
      toast.error('Export failed');
    }
  };

  if (loading || !user || !summary) return <LogoLoader />;

  const fin = summary.financial;
  const maxSeries = Math.max(1, ...(fin.monthlySeries || []).flatMap((m) => [m.income, m.expense]));

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Financial & Enterprise Reports</h1>
            <p className="text-sm text-slate-400 mt-1">Real-time P&L analytics, student fee collection, project financials & CSV exports</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field w-40 text-xs" />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field w-40 text-xs" />
            <button onClick={() => loadSummary(dateFrom, dateTo)} className="btn-primary text-xs">Generate</button>
          </div>
        </div>

        {/* P&L KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="erp-card p-6 border-emerald-500/20">
            <p className="text-xs uppercase font-bold text-slate-400">Income (Selected Range)</p>
            <p className="text-3xl font-extrabold text-emerald-400 mt-2">{formatINR(fin.totalIncome)}</p>
          </div>
          <div className="erp-card p-6 border-rose-500/20">
            <p className="text-xs uppercase font-bold text-slate-400">Expenses (Selected Range)</p>
            <p className="text-3xl font-extrabold text-rose-400 mt-2">{formatINR(fin.totalExpenses)}</p>
          </div>
          <div className="erp-card p-6 border-cyan-500/30">
            <p className="text-xs uppercase font-bold text-cyan-400">Net Profit / Loss</p>
            <p className={`text-3xl font-extrabold mt-2 ${fin.netProfit >= 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
              {formatINR(fin.netProfit)}
            </p>
          </div>
        </div>

        {/* Monthly Chart & Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 erp-card p-6">
            <h2 className="text-base font-bold mb-4">6-Month Income vs Expense Trend</h2>
            <div className="h-52 flex items-end justify-between gap-3 pt-4 border-b border-white/10 pb-2">
              {(fin.monthlySeries || []).map((m) => (
                <div key={m.ym} className="flex-1 flex flex-col items-center gap-2">
                  <div className="flex items-end gap-1.5 h-[165px]">
                    <div title={`Income: ${formatINR(m.income)}`} style={{ height: `${Math.max(4, Math.round((m.income / maxSeries) * 160))}px` }} className="w-5 sm:w-7 rounded-t-md bg-emerald-400" />
                    <div title={`Expense: ${formatINR(m.expense)}`} style={{ height: `${Math.max(4, Math.round((m.expense / maxSeries) * 160))}px` }} className="w-5 sm:w-7 rounded-t-md bg-rose-400" />
                  </div>
                  <span className="text-[11px] text-slate-400">{m.month}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="erp-card p-6 space-y-4">
            <h2 className="text-base font-bold">Revenue & Expense Mix</h2>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-emerald-400">Income by Source</p>
              {fin.incomeByType.length === 0 ? <p className="text-xs text-slate-400">No income in range</p> : fin.incomeByType.map((i) => (
                <div key={i.type} className="flex justify-between text-xs p-2 rounded-lg bg-white/[0.03]">
                  <span>{i.type}</span>
                  <span className="font-mono font-bold text-emerald-300">{formatINR(i.total)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2 border-t border-white/10">
              <p className="text-xs font-bold uppercase text-rose-400">Expenses by Category</p>
              {fin.expenseByType.length === 0 ? <p className="text-xs text-slate-400">No expenses in range</p> : fin.expenseByType.map((e) => (
                <div key={e.type} className="flex justify-between text-xs p-2 rounded-lg bg-white/[0.03]">
                  <span>{e.type}</span>
                  <span className="font-mono font-bold text-rose-300">{formatINR(e.total)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* One-Click Export Center */}
        <div className="erp-card p-6">
          <h2 className="text-base font-bold mb-4">Downloadable ERP Reports (CSV)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'Income Ledger Export',
                desc: 'All student fees, project payments & manual entries',
                action: () => downloadCSV(`/api/income?date_from=${dateFrom}&date_to=${dateTo}`, `income_${dateFrom}_${dateTo}.csv`, (d) => {
                  const rows = [['Date', 'Type', 'Source', 'Amount', 'Mode', 'Description'].join(',')];
                  (d.incomes || []).forEach((r) => rows.push([String(r.incomeDate).slice(0, 10), r.incomeType, `"${r.sourceName}"`, r.amount, r.paymentMode, `"${(r.description || '').replace(/"/g, '""')}"`].join(',')));
                  return rows.join('\n');
                }),
              },
              {
                title: 'Company Expenses Export',
                desc: 'Office, Personal, Salary, Project & SaaS expenses',
                action: () => downloadCSV(`/api/company-expenses?date_from=${dateFrom}&date_to=${dateTo}`, `expenses_${dateFrom}_${dateTo}.csv`, (d) => {
                  const rows = [['Date', 'Category', 'Amount', 'Mode', 'Vendor', 'Purpose'].join(',')];
                  (d.expenses || []).forEach((r) => rows.push([String(r.expenseDate).slice(0, 10), r.expenseType, r.amount, r.paymentMode, `"${r.vendor || ''}"`, `"${(r.purpose || '').replace(/"/g, '""')}"`].join(',')));
                  return rows.join('\n');
                }),
              },
              {
                title: 'Students & Fee Dues Export',
                desc: 'Course enrollments, paid amounts & pending balances',
                action: () => downloadCSV('/api/students', `students_fees.csv`, (d) => {
                  const rows = [['Code', 'Name', 'Mobile', 'Course', 'Total Fees', 'Paid', 'Pending'].join(',')];
                  (d.students || []).forEach((s) => rows.push([s.studentCode || s.id, `"${s.fullName}"`, s.mobileNumber, `"${s.courseName}"`, s.totalFees, s.paidAmount, s.pendingAmount].join(',')));
                  return rows.join('\n');
                }),
              },
              {
                title: 'Attendance Report',
                desc: 'Clock-in/out times, locations & status',
                action: () => downloadCSV(`/api/attendance?start_date=${dateFrom}&end_date=${dateTo}`, `attendance_${dateFrom}_${dateTo}.csv`, (d) => {
                  const rows = [['Date', 'Employee', 'ClockIn', 'ClockOut', 'Hours', 'Status'].join(',')];
                  (d.attendance || []).forEach((a) => rows.push([String(a.date).slice(0, 10), `"${a.employeeName}"`, a.clockIn || '', a.clockOut || '', a.totalHours || '', a.status].join(',')));
                  return rows.join('\n');
                }),
              },
              {
                title: 'Employees Directory',
                desc: 'Full staff & intern roster with roles & departments',
                action: () => downloadCSV('/api/employees', `employees.csv`, (d) => {
                  const rows = [['EmpCode', 'Name', 'Email', 'Phone', 'Role', 'Department', 'Designation'].join(',')];
                  (d.employees || []).forEach((e) => rows.push([e.employeeId, `"${e.fullName}"`, e.email, e.phone || '', e.role, `"${e.department || ''}"`, `"${e.designation || ''}"`].join(',')));
                  return rows.join('\n');
                }),
              },
              {
                title: 'Projects Financial Report',
                desc: 'Project budgets, received amounts & pending balances',
                action: () => downloadCSV('/api/projects', `projects_financials.csv`, (d) => {
                  const rows = [['Code', 'Project', 'Client', 'Status', 'Budget', 'Received', 'Pending', 'PaymentStatus'].join(',')];
                  (d.projects || []).forEach((p) => rows.push([p.projectCode, `"${p.name}"`, `"${p.clientName || ''}"`, p.status, p.budget || 0, p.receivedAmount || 0, p.pendingAmount || 0, p.paymentStatus || 'Pending'].join(',')));
                  return rows.join('\n');
                }),
              },
            ].map((rep) => (
              <div key={rep.title} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm">{rep.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{rep.desc}</p>
                </div>
                <button onClick={rep.action} className="btn-secondary text-xs py-2">⬇ Download CSV</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
