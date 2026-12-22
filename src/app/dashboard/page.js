'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';
import { formatINR } from '../../../lib/pdfReceipts';

const handleSessionExpiry = (data, router) => {
  if (data?.sessionExpired) {
    ['token', 'sessionToken', 'user'].forEach((k) => localStorage.removeItem(k));
    toast.error('Session expired! You logged in from another device.');
    router.push('/login?sessionExpired=true');
    return true;
  }
  return false;
};

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [pmStats, setPmStats] = useState({});
  const [myStats, setMyStats] = useState({});
  const [reminders, setReminders] = useState([]);
  const [anniversaries, setAnniversaries] = useState({ birthdays: [], workAnniversaries: [], companyAnniversary: null });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push('/login'); return; }
    const parsed = JSON.parse(userData);
    setUser(parsed);
    loadDashboard(parsed, token);
  }, []);

  const loadDashboard = async (parsedUser, token) => {
    try {
      const ovRes = await fetch('/api/dashboard/overview', { headers: { Authorization: `Bearer ${token}` } });
      const ovData = await ovRes.json();
      if (handleSessionExpiry(ovData, router)) return;
      if (ovData.success) {
        setOverview(ovData);
        if (ovData.myStats) setMyStats(ovData.myStats);
        if (ovData.reminders) setReminders(ovData.reminders);
      }

      if (parsedUser.role === 'project_manager') {
        const [pRes, tRes] = await Promise.all([
          fetch('/api/projects', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        const [pData, tData] = await Promise.all([pRes.json(), tRes.json()]);
        setPmStats({
          activeProjects: (pData.projects || []).length,
          totalTasks: (tData.tasks || []).length,
          pendingTasks: (tData.tasks || []).filter((t) => t.status === 'todo').length,
          completedTasks: (tData.tasks || []).filter((t) => t.status === 'done').length,
        });
      }

      try {
        const annRes = await fetch('/api/anniversaries', { headers: { Authorization: `Bearer ${token}` } });
        const annData = await annRes.json();
        if (annData.success) setAnniversaries(annData);
      } catch {}
    } catch {
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading || !user) return <LogoLoader />;

  const isExecutive = user.role === 'admin' || user.role === 'hr';
  const stats = overview?.stats || {};
  const chartData = overview?.chartData || [];
  const maxChartVal = Math.max(1, ...chartData.flatMap((d) => [d.income, d.expense]));
  const netProfit = (stats.totalIncome || 0) - (stats.totalExpenses || 0);
  const paidStu = stats.paidStudents || 0;
  const unpaidStu = stats.unpaidStudents || 0;
  const stuTotal = Math.max(1, paidStu + unpaidStu);
  const paidPct = Math.round((paidStu / stuTotal) * 100);

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        {/* Dark & White Hero Greeting Banner */}
        <div className="erp-card-dark p-6 relative overflow-hidden">
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                Codeat Infotech · {user.role.replace('_', ' ').toUpperCase()} PORTAL
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
                Welcome back, {user.employee?.firstName || user.email?.split('@')[0]}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>

            {isExecutive ? (
              <div className="flex flex-wrap gap-2">
                <Link href="/students" className="px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold shadow transition">+ Enroll Student</Link>
                <Link href="/income" className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white border border-white/25 text-xs font-semibold transition">+ Income</Link>
                <Link href="/expenses" className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white border border-white/25 text-xs font-semibold transition">+ Expense</Link>
                <Link href="/letterhead" className="px-4 py-2 rounded-xl bg-[#0891b2] hover:bg-[#0e7490] text-white border border-cyan-300/30 text-xs font-bold shadow transition">Letterhead Studio</Link>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Link href="/attendance" className="px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold shadow transition">Geo Attendance</Link>
                <Link href="/leave" className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white border border-white/25 text-xs font-semibold transition">Apply Leave</Link>
                <Link href="/submissions" className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white border border-white/25 text-xs font-semibold transition">Submit Work</Link>
                <Link href="/requests" className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white border border-white/25 text-xs font-semibold transition">Ask Admin</Link>
                <Link href="/profile" className="px-4 py-2 rounded-xl bg-[#0891b2] hover:bg-[#0e7490] text-white border border-cyan-300/30 text-xs font-bold shadow transition">My Profile</Link>
              </div>
            )}
          </div>
        </div>

        {/* ADMIN / HR COMMAND CENTER */}
        {isExecutive && (
          <>
            {/* 8 KPI Bento Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Students', val: stats.totalStudents || 0, sub: `${paidStu} Paid · ${unpaidStu} Pending`, href: '/students', accent: 'from-cyan-500 to-blue-600' },
                { label: 'Active Projects', val: stats.activeProjects || 0, sub: `${stats.totalProjects || 0} Total projects`, href: '/projects', accent: 'from-indigo-500 to-purple-600' },
                { label: 'Total Income', val: formatINR(stats.totalIncome), sub: `Today: ${formatINR(stats.todayIncome)} · Mo: ${formatINR(stats.monthlyIncome)}`, href: '/income', accent: 'from-emerald-500 to-teal-600' },
                { label: 'Total Expenses', val: formatINR(stats.totalExpenses), sub: `This Month: ${formatINR(stats.monthlyExpenses)}`, href: '/expenses', accent: 'from-rose-500 to-orange-600' },
                { label: 'Pending Fees', val: formatINR(stats.pendingFees), sub: 'Student & Intern dues', href: '/students', accent: 'from-amber-500 to-orange-600' },
                { label: 'Net Profit', val: formatINR(netProfit), sub: netProfit >= 0 ? 'Positive margin' : 'Deficit', href: '/reports', accent: netProfit >= 0 ? 'from-teal-500 to-emerald-600' : 'from-rose-600 to-red-700' },
                { label: 'Staff Present Today', val: `${stats.presentToday || 0} / ${stats.totalEmployees || 0}`, sub: `${stats.pendingLeaves || 0} Pending leaves`, href: '/attendance', accent: 'from-sky-500 to-cyan-600' },
                { label: 'Founder Wallet', val: formatINR(stats.walletBalance), sub: 'Personal capital ledger', href: '/wallet', accent: 'from-violet-500 to-fuchsia-600' },
              ].map((k) => (
                <Link key={k.label} href={k.href} className="erp-card p-5 card-hover block">
                  <div className={`w-9 h-1.5 rounded-full bg-gradient-to-r ${k.accent} mb-3`} />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{k.label}</p>
                  <p className="text-xl sm:text-2xl font-extrabold mt-1 truncate">{k.val}</p>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">{k.sub}</p>
                </Link>
              ))}
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Income vs Expense 6-Month Bar Chart */}
              <div className="lg:col-span-2 erp-card p-6">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h2 className="text-base font-bold">Income vs Expense (Last 6 Months)</h2>
                    <p className="text-xs text-slate-400">Live company cashflow</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" /> Income</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-rose-400 inline-block" /> Expense</span>
                  </div>
                </div>
                <div className="h-52 flex items-end justify-between gap-3 pt-4 border-b border-slate-200 pb-2">
                  {chartData.map((d) => {
                    const incH = Math.max(6, Math.round((d.income / maxChartVal) * 165));
                    const expH = Math.max(6, Math.round((d.expense / maxChartVal) * 165));
                    return (
                      <div key={d.month} className="flex-1 flex flex-col items-center gap-2">
                        <div className="flex items-end gap-1.5 h-[170px]">
                          <div title={`Income: ${formatINR(d.income)}`} style={{ height: `${incH}px` }} className="w-5 sm:w-7 rounded-t-md bg-gradient-to-t from-[#196B7A] to-[#0891b2] transition-all" />
                          <div title={`Expense: ${formatINR(d.expense)}`} style={{ height: `${expH}px` }} className="w-5 sm:w-7 rounded-t-md bg-gradient-to-t from-rose-600 to-rose-400 transition-all" />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500">{d.month}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Fee Collection Status Donut */}
              <div className="erp-card p-6 flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Student Fee Status</h2>
                  <p className="text-xs text-slate-500">Paid vs Pending enrollments</p>
                </div>
                <div className="relative flex items-center justify-center my-4">
                  <svg viewBox="0 0 120 120" className="w-36 h-36 -rotate-90">
                    <circle cx="60" cy="60" r="48" fill="none" stroke="#fef3c7" strokeWidth="14" />
                    {paidPct > 0 && (
                      <circle
                        cx="60" cy="60" r="48" fill="none" stroke="#196B7A" strokeWidth="14"
                        strokeDasharray={`${(paidPct / 100) * 301.6} 301.6`} strokeLinecap="round"
                      />
                    )}
                  </svg>
                  <div className="absolute text-center">
                    <p className="text-2xl font-extrabold text-slate-900">{paidPct}%</p>
                    <p className="text-[10px] uppercase text-slate-500">Cleared</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200">
                    <p className="text-slate-500">Paid</p>
                    <p className="font-bold text-[#196B7A] mt-0.5">{paidStu}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <p className="text-slate-500">Pending</p>
                    <p className="font-bold text-amber-700 mt-0.5">{unpaidStu}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Activity Grids */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Recent Students */}
              <div className="erp-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold">Recent Students</h2>
                  <Link href="/students" className="text-xs text-cyan-400 hover:underline">View All →</Link>
                </div>
                {(overview?.recentStudents || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No enrolled students yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.recentStudents.map((s) => (
                      <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/5">
                        <div>
                          <p className="text-sm font-bold">{s.fullName}</p>
                          <p className="text-xs text-slate-400">{s.courseName}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-xs font-bold">{formatINR(s.totalFees)}</p>
                          <span className={`text-[10px] font-bold ${s.pendingAmount <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {s.pendingAmount <= 0 ? 'Paid' : `Due ${formatINR(s.pendingAmount)}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Projects */}
              <div className="erp-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold">Recent Projects</h2>
                  <Link href="/projects" className="text-xs text-cyan-400 hover:underline">View All →</Link>
                </div>
                {(overview?.recentProjects || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No projects yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.recentProjects.map((p) => (
                      <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/5">
                        <div>
                          <p className="text-sm font-bold">{p.name}</p>
                          <p className="text-xs text-slate-400">{p.clientName}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-xs font-bold">{formatINR(p.budget)}</p>
                          <span className={`text-[10px] font-bold ${
                            p.paymentStatus === 'Completed' ? 'text-emerald-400' : p.paymentStatus === 'Partial' ? 'text-amber-400' : 'text-rose-400'
                          }`}>
                            {p.paymentStatus}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* PROJECT MANAGER DASHBOARD */}
        {user.role === 'project_manager' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Active Projects', val: pmStats.activeProjects || 0, href: '/projects' },
              { label: 'Total Tasks', val: pmStats.totalTasks || 0, href: '/tasks' },
              { label: 'Pending Tasks', val: pmStats.pendingTasks || 0, href: '/tasks' },
              { label: 'Completed Tasks', val: pmStats.completedTasks || 0, href: '/tasks' },
            ].map((k) => (
              <Link key={k.label} href={k.href} className="erp-card p-5 card-hover">
                <p className="text-xs font-semibold uppercase text-slate-400">{k.label}</p>
                <p className="text-3xl font-extrabold mt-2">{k.val}</p>
              </Link>
            ))}
          </div>
        )}

        {/* EMPLOYEE / INTERN / STUDENT DASHBOARD */}
        {(user.role === 'employee' || user.role === 'intern') && (
          <>
            {reminders.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {reminders.map((r, i) => (
                  <Link key={i} href={r.href} className={`p-3.5 rounded-2xl border text-xs font-semibold transition hover:shadow-md ${r.tone}`}>
                    {r.text} →
                  </Link>
                ))}
              </div>
            )}

            {/* Today's Shift Live Banner */}
            <div className="erp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
                  overview?.todayAttendance?.clockOut ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                  overview?.todayAttendance?.clockIn ? 'bg-cyan-50 text-[#196B7A] border border-cyan-200' :
                  'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {overview?.todayAttendance?.clockOut ? '✓' : overview?.todayAttendance?.clockIn ? '⏱' : '📍'}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Today&apos;s Shift Status</p>
                  <h2 className="text-base font-extrabold text-slate-900 mt-0.5">
                    {overview?.todayAttendance?.clockOut
                      ? `Shift Completed (${overview.todayAttendance.totalHours || 0} hrs)`
                      : overview?.todayAttendance?.clockIn
                        ? `Clocked In at ${String(overview.todayAttendance.clockIn).slice(0, 5)} · Shift Active`
                        : 'Not Clocked In Today'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {user.employee?.department || 'Team'} · {user.employee?.designation || user.role} · ID: {user.employee?.employeeId || '—'}
                  </p>
                </div>
              </div>
              <Link href="/attendance" className="btn-primary text-xs self-start sm:self-center whitespace-nowrap">
                {overview?.todayAttendance?.clockIn && !overview?.todayAttendance?.clockOut ? 'Go to Clock Out →' : 'Open Geo-Attendance →'}
              </Link>
            </div>

            {/* 6 Employee KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <Link href="/attendance" className="erp-card p-5 card-hover">
                <p className="text-[11px] uppercase text-slate-500 font-bold">This Month</p>
                <p className="text-2xl font-extrabold mt-2 text-[#196B7A]">{myStats.attendanceThisMonth || 0} Days</p>
                <p className="text-[11px] text-slate-500 mt-1">{Number(myStats.totalHoursThisMonth || 0).toFixed(1)} hrs logged</p>
              </Link>
              <Link href="/tasks" className="erp-card p-5 card-hover">
                <p className="text-[11px] uppercase text-slate-500 font-bold">My Tasks</p>
                <p className="text-2xl font-extrabold mt-2 text-slate-900">{myStats.myTasks || 0}</p>
                <p className="text-[11px] text-emerald-700 font-semibold mt-1">{myStats.completedTasks || 0} Completed</p>
              </Link>
              <Link href="/leave" className="erp-card p-5 card-hover">
                <p className="text-[11px] uppercase text-slate-500 font-bold">Leave Status</p>
                <p className="text-2xl font-extrabold mt-2 text-amber-700">{myStats.pendingLeaves || 0} Pend.</p>
                <p className="text-[11px] text-slate-500 mt-1">{myStats.approvedLeaves || 0} Approved this yr</p>
              </Link>
              <Link href={user.role === 'intern' ? '/fees' : '/payroll'} className="erp-card p-5 card-hover">
                <p className="text-[11px] uppercase text-slate-500 font-bold">{user.role === 'intern' ? 'Intern Fees' : 'My Payslips'}</p>
                <p className="text-2xl font-extrabold mt-2 text-emerald-700">
                  {user.role === 'intern'
                    ? (overview?.myInternFees ? formatINR(overview.myInternFees.remainingAmount) : 'Cleared')
                    : (overview?.myPayslipsCount || 0)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">{user.role === 'intern' ? 'Remaining / Receipts' : 'Download PDF slips'}</p>
              </Link>
              <Link href="/requests" className="erp-card p-5 card-hover">
                <p className="text-[11px] uppercase text-slate-500 font-bold">Requests</p>
                <p className="text-2xl font-extrabold mt-2 text-indigo-700">{myStats.pendingRequests || 0}</p>
                <p className="text-[11px] text-slate-500 mt-1">Pending admin review</p>
              </Link>
              <Link href="/achievements" className="erp-card p-5 card-hover">
                <p className="text-[11px] uppercase text-slate-500 font-bold">Kudos Points</p>
                <p className="text-2xl font-extrabold mt-2 text-[#0f172a]">{myStats.achievementsPoints || 0} pts</p>
                <p className="text-[11px] text-slate-500 mt-1">View recognitions</p>
              </Link>
            </div>

            {/* Intern Fees Card (when assigned) */}
            {overview?.myInternFees && (
              <div className="erp-card p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Internship Fee Summary</h2>
                    <p className="text-xs text-slate-500">Your agreed fee schedule and downloadable PDF receipts</p>
                  </div>
                  <Link href="/fees" className="btn-secondary text-xs">View Full Receipts →</Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-[10px] uppercase font-bold text-slate-500">Total Fee</p>
                    <p className="text-xl font-extrabold text-slate-900 mt-1">{formatINR(overview.myInternFees.totalFees)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <p className="text-[10px] uppercase font-bold text-emerald-700">Paid Amount</p>
                    <p className="text-xl font-extrabold text-emerald-700 mt-1">{formatINR(overview.myInternFees.paidAmount)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                    <p className="text-[10px] uppercase font-bold text-amber-800">Remaining Due</p>
                    <p className="text-xl font-extrabold text-amber-800 mt-1">{formatINR(overview.myInternFees.remainingAmount)}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Enrolled Courses Card */}
            {(overview?.myStudentRecords || []).length > 0 && (
              <div className="erp-card p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-bold text-slate-900">My Enrolled Course &amp; Fees</h2>
                  <Link href="/students" className="text-xs font-semibold text-[#196B7A] hover:underline">Download Slips →</Link>
                </div>
                <div className="grid gap-3">
                  {overview.myStudentRecords.map((s) => (
                    <div key={s.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{s.courseName}</p>
                        <p className="text-xs text-slate-500">Paid: {formatINR(s.paidAmount)} / {formatINR(s.totalFees)}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${s.pendingAmount <= 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                        {s.pendingAmount <= 0 ? 'Fully Paid' : `Due ${formatINR(s.pendingAmount)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2-Column Live Workspace: My Active Tasks + Holidays & Requests */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="erp-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900">My Recent Tasks</h2>
                  <div className="flex gap-3">
                    <Link href="/submissions" className="text-xs font-semibold text-[#196B7A] hover:underline">Submit Work</Link>
                    <Link href="/tasks" className="text-xs font-semibold text-slate-600 hover:underline">View All →</Link>
                  </div>
                </div>
                {(overview?.recentTasks || []).length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-sm font-semibold text-slate-700">No tasks assigned yet</p>
                    <p className="text-xs text-slate-500 mt-1">Tasks assigned by your manager or admin will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {overview.recentTasks.map((t) => (
                      <Link key={t.id} href="/tasks" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#196B7A] transition">
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-bold text-slate-900 truncate">{t.title}</p>
                          <p className="text-xs text-slate-500">{t.projectName}{t.dueDate ? ` · Due ${new Date(t.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}</p>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize whitespace-nowrap ${
                          t.status === 'done' || t.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          t.status === 'in_progress' ? 'bg-cyan-50 text-[#196B7A] border border-cyan-200' :
                          'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}>
                          {String(t.status || 'todo').replace('_', ' ')}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="erp-card p-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-slate-900">Upcoming Holidays</h2>
                    <Link href="/holidays" className="text-xs font-semibold text-[#196B7A] hover:underline">Calendar →</Link>
                  </div>
                  {(overview?.upcomingHolidays || []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">No upcoming holidays scheduled.</p>
                  ) : (
                    <div className="space-y-2">
                      {overview.upcomingHolidays.map((h) => (
                        <div key={h.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <div>
                            <p className="text-sm font-bold text-slate-900">{h.title}</p>
                            <p className="text-xs text-slate-500">{new Date(h.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · {h.totalDays} day{h.totalDays > 1 ? 's' : ''}</p>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#196B7A] border border-teal-200">
                            {h.isOptional ? 'Optional' : 'Official'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-slate-900">Recent Requests to Admin</h2>
                    <Link href="/requests" className="text-xs font-semibold text-[#196B7A] hover:underline">New Request →</Link>
                  </div>
                  {(overview?.recentRequests || []).length === 0 ? (
                    <p className="text-xs text-slate-500">No requests submitted yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {overview.recentRequests.map((reqItem) => (
                        <div key={reqItem.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                          <span className="font-semibold text-slate-800 truncate pr-2">{reqItem.subject}</span>
                          <span className={`px-2 py-0.5 rounded-full font-bold capitalize ${
                            reqItem.status === 'approved' ? 'bg-emerald-50 text-emerald-700' :
                            reqItem.status === 'rejected' ? 'bg-rose-50 text-rose-700' :
                            'bg-amber-50 text-amber-800'
                          }`}>{reqItem.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Birthdays & Anniversaries */}
        {(anniversaries.birthdays?.length > 0 || anniversaries.workAnniversaries?.length > 0) && (
          <div className="erp-card p-6">
            <h2 className="text-base font-bold mb-3">Celebrations & Milestones</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {anniversaries.birthdays?.map((b, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                  🎂 <strong>{b.fullName}</strong> — Birthday {b.isToday ? 'Today!' : `in ${b.daysUntil} days`}
                </div>
              ))}
              {anniversaries.workAnniversaries?.map((w, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                  🎉 <strong>{w.fullName}</strong> — {w.yearsCompleted} Year Work Anniversary
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
