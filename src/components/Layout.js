'use client';

import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import NavSearch from './NavSearch';

const RC = {
  admin:           { label: 'Admin',            panel: 'Admin Panel',          tagline: 'Complete company control — finance, HR, academy, CRM & letterhead.', badge: 'bg-white/10 text-cyan-300 border-cyan-400/30', av: 'from-[#196B7A] to-[#0891b2]' },
  hr:              { label: 'HR',               panel: 'HR Panel',             tagline: 'Manage staff, attendance, payroll, leaves & student admissions.', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30', av: 'from-emerald-600 to-teal-600' },
  project_manager: { label: 'Project Manager',  panel: 'Project Panel',        tagline: 'Lead software projects, CRM deals, sprints & engineering team.', badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30', av: 'from-indigo-600 to-blue-600' },
  employee:        { label: 'Staff',            panel: 'Staff Portal',         tagline: 'Geo-attendance, tasks, payslips, leave & team collaboration.', badge: 'bg-sky-500/15 text-sky-300 border-sky-400/30', av: 'from-sky-600 to-cyan-600' },
  intern:          { label: 'Student / Intern', panel: 'Student & Intern Portal', tagline: 'Track your fees, receipts, attendance, tasks & training.', badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30', av: 'from-amber-600 to-orange-600' },
};

const IC = {
  '/dashboard':    'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  '/courses':      'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
  '/students':     'M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z',
  '/fees':         'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  '/income':       'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6',
  '/expenses':     'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
  '/wallet':       'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  '/payroll':      'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  '/leads':        'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
  '/letterhead':   'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  '/employees':    'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  '/projects':     'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z',
  '/attendance':   'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  '/leave':        'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  '/reports':      'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  '/tasks':        'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2m-6 9l2 2 4-4',
  '/assets':       'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  '/performance':  'M13 10V3L4 14h7v7l9-11h-7z',
  '/training':     'M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z',
  '/discussions':  'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  '/interviews':   'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  '/submissions':  'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12',
  '/requests':     'M8 10h8M8 14h5M6 4h12a2 2 0 012 2v12l-4-2H6a2 2 0 01-2-2V6a2 2 0 012-2z',
  '/holidays':     'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z',
  '/achievements': 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z',
  '/complaints':   'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
  '/team':         'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
  '/profile':      'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  '/settings':     'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
};

const MENUS = {
  admin: [
    { g: 'Command',          items: [{ n: 'Dashboard', p: '/dashboard' }, { n: 'Reports & BI', p: '/reports' }] },
    { g: 'Academy & Fees',   items: [{ n: 'Courses', p: '/courses' }, { n: 'Students & Slips', p: '/students' }, { n: 'Intern Fees', p: '/fees' }] },
    { g: 'Finance & Ledger', items: [{ n: 'Income Ledger', p: '/income' }, { n: 'Expenses Hub', p: '/expenses' }, { n: 'My Wallet', p: '/wallet' }, { n: 'Payroll & Slips', p: '/payroll' }] },
    { g: 'CRM & Delivery',   items: [{ n: 'CRM Leads', p: '/leads' }, { n: 'Projects', p: '/projects' }, { n: 'Tasks', p: '/tasks' }, { n: 'Submissions', p: '/submissions' }] },
    { g: 'People & HR',      items: [{ n: 'Employees', p: '/employees' }, { n: 'Attendance (Geo)', p: '/attendance' }, { n: 'Leave Management', p: '/leave' }, { n: 'Interviews', p: '/interviews' }, { n: 'Performance', p: '/performance' }] },
    { g: 'Official Studio',  items: [{ n: 'Letterhead & Docs', p: '/letterhead' }] },
    { g: 'Company & System', items: [{ n: 'Discussions', p: '/discussions' }, { n: 'Assets', p: '/assets' }, { n: 'Training', p: '/training' }, { n: 'Requests', p: '/requests' }, { n: 'Holidays', p: '/holidays' }, { n: 'Achievements', p: '/achievements' }, { n: 'Complaints', p: '/complaints' }, { n: 'Settings', p: '/settings' }] },
  ],
  hr: [
    { g: 'Command',          items: [{ n: 'Dashboard', p: '/dashboard' }, { n: 'Reports & BI', p: '/reports' }] },
    { g: 'People & HR',      items: [{ n: 'Employees', p: '/employees' }, { n: 'Attendance (Geo)', p: '/attendance' }, { n: 'Leave Management', p: '/leave' }, { n: 'Payroll & Slips', p: '/payroll' }, { n: 'Interviews', p: '/interviews' }, { n: 'Performance', p: '/performance' }] },
    { g: 'Academy & Finance',items: [{ n: 'Courses', p: '/courses' }, { n: 'Students & Slips', p: '/students' }, { n: 'Intern Fees', p: '/fees' }, { n: 'Income Ledger', p: '/income' }, { n: 'Expenses Hub', p: '/expenses' }] },
    { g: 'Official Studio',  items: [{ n: 'Letterhead & Docs', p: '/letterhead' }] },
    { g: 'Operations',       items: [{ n: 'CRM Leads', p: '/leads' }, { n: 'Projects', p: '/projects' }, { n: 'Submissions', p: '/submissions' }, { n: 'Requests', p: '/requests' }, { n: 'Assets', p: '/assets' }, { n: 'Training', p: '/training' }, { n: 'Holidays', p: '/holidays' }, { n: 'Achievements', p: '/achievements' }, { n: 'Complaints', p: '/complaints' }, { n: 'Discussions', p: '/discussions' }] },
  ],
  project_manager: [
    { g: 'Command',          items: [{ n: 'Dashboard', p: '/dashboard' }, { n: 'Reports & BI', p: '/reports' }] },
    { g: 'Delivery & CRM',   items: [{ n: 'CRM Leads', p: '/leads' }, { n: 'Projects', p: '/projects' }, { n: 'Tasks', p: '/tasks' }, { n: 'Submissions', p: '/submissions' }, { n: 'Team', p: '/team' }] },
    { g: 'My Desk',          items: [{ n: 'Attendance (Geo)', p: '/attendance' }, { n: 'Leave', p: '/leave' }, { n: 'My Payslips', p: '/payroll' }, { n: 'Requests', p: '/requests' }, { n: 'Discussions', p: '/discussions' }, { n: 'Profile', p: '/profile' }] },
  ],
  employee: [
    { g: 'Overview',         items: [{ n: 'Dashboard', p: '/dashboard' }] },
    { g: 'My Work',          items: [{ n: 'Attendance (Geo)', p: '/attendance' }, { n: 'Leave', p: '/leave' }, { n: 'Tasks', p: '/tasks' }, { n: 'Submit Work', p: '/submissions' }, { n: 'Requests', p: '/requests' }] },
    { g: 'Finance & Growth', items: [{ n: 'My Payslips', p: '/payroll' }, { n: 'Expense Claims', p: '/expenses' }, { n: 'Performance', p: '/performance' }, { n: 'Training', p: '/training' }] },
    { g: 'Company',          items: [{ n: 'Holidays', p: '/holidays' }, { n: 'Achievements', p: '/achievements' }, { n: 'Complaints', p: '/complaints' }, { n: 'Discussions', p: '/discussions' }, { n: 'Profile', p: '/profile' }] },
  ],
  intern: [
    { g: 'Overview',         items: [{ n: 'Dashboard', p: '/dashboard' }] },
    { g: 'Academy & Fees',   items: [{ n: 'My Course & Fees', p: '/students' }, { n: 'Intern Fees & Slips', p: '/fees' }, { n: 'Training', p: '/training' }, { n: 'Performance', p: '/performance' }] },
    { g: 'My Work',          items: [{ n: 'Attendance (Geo)', p: '/attendance' }, { n: 'Leave', p: '/leave' }, { n: 'Tasks', p: '/tasks' }, { n: 'Submit Work', p: '/submissions' }, { n: 'Requests', p: '/requests' }, { n: 'Expense Claims', p: '/expenses' }] },
    { g: 'Company',          items: [{ n: 'Holidays', p: '/holidays' }, { n: 'Achievements', p: '/achievements' }, { n: 'Complaints', p: '/complaints' }, { n: 'Discussions', p: '/discussions' }, { n: 'Profile', p: '/profile' }] },
  ],
};

function NavIcon({ path, className = 'w-4 h-4' }) {
  const d = IC[path] || IC['/dashboard'];
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={d} />
    </svg>
  );
}

export default function Layout({ children, user: propUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(propUser || null);
  const [quickOpen, setQuickOpen] = useState(false);
  const navRef = useRef(null);
  const activeItemRef = useRef(null);

  useLayoutEffect(() => {
    if (propUser) {
      setUser(propUser);
      return;
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('user');
        if (saved) setUser(JSON.parse(saved));
      } catch {}
    }
  }, [propUser]);

  const cleanPath = (pathname || '/').replace(/\/$/, '') || '/';
  const role = user?.role || 'employee';
  const cfg = RC[role] || RC.employee;
  const groups = MENUS[role] || MENUS.employee;
  const allItems = groups.flatMap((g) => g.items);
  const isItemActive = (p) => cleanPath === p || (p !== '/dashboard' && cleanPath.startsWith(`${p}/`));
  const active = allItems.find((i) => isItemActive(i.p));

  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof window === 'undefined') return;
    const savedScroll = sessionStorage.getItem('codeat_sidebar_scroll');
    if (savedScroll !== null) {
      const top = Number(savedScroll);
      if (!Number.isNaN(top)) navEl.scrollTop = top;
    }
    const actEl = activeItemRef.current;
    if (actEl) {
      const navRect = navEl.getBoundingClientRect();
      const actRect = actEl.getBoundingClientRect();
      if (actRect.top < navRect.top || actRect.bottom > navRect.bottom) {
        actEl.scrollIntoView({ block: 'nearest' });
      }
      sessionStorage.setItem('codeat_sidebar_scroll', String(navEl.scrollTop));
    }
  }, [cleanPath, role]);

  const displayName = user?.employee?.fullName || (user?.employee ? `${user.employee.firstName || ''} ${user.employee.lastName || ''}`.trim() : '') || user?.email || 'User';
  const firstName = user?.employee?.firstName || displayName.split(' ')[0] || 'User';
  const initials = displayName.split(' ').filter(Boolean).map((c) => c[0]).join('').slice(0, 2).toUpperCase() || 'CI';
  const designation = user?.employee?.designation || cfg.label;

  const validateSession = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.status === 401 && data.sessionExpired) {
        ['token', 'sessionToken', 'user'].forEach((k) => localStorage.removeItem(k));
        toast.error('Logged out — another device signed in.', { duration: 5000, icon: '🔐' });
        router.push('/login?sessionExpired=true');
      }
    } catch {}
  }, [router]);

  useEffect(() => {
    if (pathname === '/login' || pathname === '/register') return;
    validateSession();
    const iv = setInterval(validateSession, 30000);
    const onVis = () => { if (document.visibilityState === 'visible') validateSession(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [pathname, validateSession]);

  const logout = () => {
    ['token', 'sessionToken', 'user'].forEach((k) => localStorage.removeItem(k));
    router.push('/login');
  };

  if (pathname === '/login' || pathname === '/register') return <>{children}</>;

  return (
    <div className="erp-shell h-screen overflow-hidden flex bg-[#eef2f7] text-slate-900">
      {/* ── DARK EXECUTIVE SIDEBAR ───────────────────────────────────────── */}
      <aside className={`
        ${open ? 'translate-x-0' : '-translate-x-full'}
        fixed inset-y-0 left-0 z-40 w-64
        lg:static lg:translate-x-0 lg:flex-shrink-0
        flex flex-col h-full
        transition-transform duration-300 ease-out
        bg-gradient-to-b from-[#0b1324] via-[#0f172a] to-[#09111f]
        text-slate-100 border-r border-slate-800 shadow-xl
      `}>
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/10 flex-shrink-0">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 p-1 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center overflow-hidden shadow-sm flex-shrink-0">
              <img src="/letterhead/top.png" alt="Codeat Infotech" className="h-full w-full object-contain drop-shadow" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight text-white truncate">
                CODEAT <span className="text-cyan-400">ERP</span>
              </p>
              <p className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Infotech Suite</p>
            </div>
          </Link>
          <button onClick={() => setOpen(false)} className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          ref={navRef}
          onScroll={(e) => {
            if (typeof window !== 'undefined') {
              sessionStorage.setItem('codeat_sidebar_scroll', String(e.currentTarget.scrollTop));
            }
          }}
          className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4"
        >
          {groups.map((grp) => (
            <div key={grp.g}>
              <p className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-400/70 select-none">
                {grp.g}
              </p>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const isAct = isItemActive(item.p);
                  return (
                    <Link
                      key={item.p}
                      ref={isAct ? activeItemRef : null}
                      href={item.p}
                      prefetch={true}
                      onClick={() => {
                        if (navRef.current && typeof window !== 'undefined') {
                          sessionStorage.setItem('codeat_sidebar_scroll', String(navRef.current.scrollTop));
                        }
                        setOpen(false);
                      }}
                      className={`
                        flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium
                        transition-all duration-150 group relative
                        ${isAct
                          ? 'bg-gradient-to-r from-[#196B7A] to-[#0891b2] text-white font-semibold shadow-md shadow-cyan-950/50 ring-1 ring-cyan-300/35'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'}
                      `}
                    >
                      {isAct && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-cyan-300" />
                      )}
                      <span className={`flex-shrink-0 ${isAct ? 'text-white' : 'text-slate-400 group-hover:text-cyan-300'} transition-colors`}>
                        <NavIcon path={item.p} className="w-[17px] h-[17px]" />
                      </span>
                      <span className="truncate">{item.n}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="flex-shrink-0 p-3 border-t border-white/10 bg-black/25">
          <Link href="/profile" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 mb-2 transition">
            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${cfg.av} flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow`}>{initials}</div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-white truncate leading-tight">{displayName}</p>
              <p className="text-[10px] text-slate-400 truncate capitalize mt-0.5">{cfg.label}</p>
            </div>
          </Link>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-slate-200 bg-white/[0.06] hover:bg-rose-500/20 hover:text-rose-200 border border-white/10 hover:border-rose-500/30 transition-all"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── MAIN WORKSPACE (CRISP WHITE + DARK ACCENTS) ─────────────────── */}
      <div className="flex flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Crisp White Topbar + Dark Context Strip */}
        <header className="flex-shrink-0 bg-white border-b border-slate-200 z-20 shadow-xs">
          <div className="flex items-center gap-3 px-4 lg:px-6 h-15">
            <button onClick={() => setOpen((p) => !p)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>

            <NavSearch role={role} />

            <div className="ml-auto flex items-center gap-2.5 flex-shrink-0">
              {(role === 'admin' || role === 'hr') && (
                <div className="relative">
                  <button
                    onClick={() => setQuickOpen((p) => !p)}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0f172a] hover:bg-[#196B7A] text-white text-xs font-semibold shadow-sm transition"
                  >
                    <span>+ Quick Action</span>
                  </button>
                  {quickOpen && (
                    <div className="absolute right-0 top-[calc(100%+8px)] w-52 rounded-2xl border border-slate-200 bg-white shadow-xl p-1.5 z-50">
                      {[
                        { label: 'Enroll Student', href: '/students' },
                        { label: 'Record Income', href: '/income' },
                        { label: 'Add Expense', href: '/expenses' },
                        { label: 'Open Letterhead Studio', href: '/letterhead' },
                        { label: 'Add CRM Lead', href: '/leads' },
                        { label: 'Generate Payroll', href: '/payroll' },
                      ].map((q) => (
                        <Link
                          key={q.href}
                          href={q.href}
                          onClick={() => setQuickOpen(false)}
                          className="block px-3 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-900 hover:text-white transition"
                        >
                          {q.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <Link href="/profile" className="flex items-center gap-2 pl-2.5 border-l border-slate-200 max-w-[200px]">
                <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${cfg.av} flex items-center justify-center text-white font-bold text-xs shadow-xs flex-shrink-0`}>{initials}</div>
                <div className="hidden md:block leading-tight min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{firstName}</p>
                  <p className="text-[10px] text-slate-500 capitalize truncate">{designation}</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Dark Sub-Strip */}
          <div className="flex items-center gap-2 px-4 lg:px-6 py-2 bg-[#0f172a] text-slate-200 text-xs">
            <Link href="/dashboard" className="text-slate-200 hover:text-cyan-300 transition font-medium">
              Home
            </Link>
            <span className="text-slate-500">/</span>
            <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${cfg.badge}`}>
              {cfg.panel}
            </span>
            {active && active.p !== '/dashboard' && (
              <>
                <span className="text-slate-500">/</span>
                <span className="font-semibold text-white">{active.n}</span>
              </>
            )}
            <span className="ml-auto text-[11px] text-slate-300 hidden md:block">{cfg.tagline}</span>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-8 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>

        {/* Footer */}
        <footer className="flex-shrink-0 h-9 flex items-center justify-between px-6 border-t border-slate-200 bg-white text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} Codeat Infotech · Enterprise ERP</span>
          <div className="hidden sm:flex items-center gap-4">
            <Link href="/letterhead" className="hover:text-[#0f172a] font-medium transition">Letterhead</Link>
            <Link href="/reports" className="hover:text-[#0f172a] font-medium transition">Reports</Link>
            <Link href="/attendance" className="hover:text-[#0f172a] font-medium transition">Attendance</Link>
          </div>
        </footer>
      </div>

      {open && <div className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden" onClick={() => setOpen(false)} />}
    </div>
  );
}
