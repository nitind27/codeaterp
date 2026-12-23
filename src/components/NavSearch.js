'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const QUICK_ROUTES = [
  { label: 'Dashboard Overview', path: '/dashboard', tag: 'Overview', roles: ['admin', 'hr', 'project_manager', 'employee', 'intern'] },
  { label: 'Courses Catalog', path: '/courses', tag: 'Academy', roles: ['admin', 'hr'] },
  { label: 'Students & Fee Slips', path: '/students', tag: 'Academy', roles: ['admin', 'hr', 'intern'] },
  { label: 'Intern Fees & Receipts', path: '/fees', tag: 'Finance', roles: ['admin', 'hr', 'intern'] },
  { label: 'Income Ledger', path: '/income', tag: 'Finance', roles: ['admin', 'hr'] },
  { label: 'Expenses & Claims', path: '/expenses', tag: 'Finance', roles: ['admin', 'hr', 'employee', 'intern'] },
  { label: 'My Wallet (Personal Ledger)', path: '/wallet', tag: 'Finance', roles: ['admin'] },
  { label: 'Payroll & Salary Slips', path: '/payroll', tag: 'HR', roles: ['admin', 'hr', 'project_manager', 'employee'] },
  { label: 'CRM Leads & Inquiries', path: '/leads', tag: 'CRM', roles: ['admin', 'hr', 'project_manager'] },
  { label: 'Projects & Milestones', path: '/projects', tag: 'Delivery', roles: ['admin', 'hr', 'project_manager'] },
  { label: 'Letterhead & Document Studio', path: '/letterhead', tag: 'Studio', roles: ['admin', 'hr'] },
  { label: 'Financial & BI Reports', path: '/reports', tag: 'Analytics', roles: ['admin', 'hr', 'project_manager'] },
  { label: 'Employees Directory', path: '/employees', tag: 'HR', roles: ['admin', 'hr'] },
  { label: 'Geo-Attendance', path: '/attendance', tag: 'HR', roles: ['admin', 'hr', 'project_manager', 'employee', 'intern'] },
  { label: 'Leave Management', path: '/leave', tag: 'HR', roles: ['admin', 'hr', 'project_manager', 'employee', 'intern'] },
  { label: 'Tasks Board', path: '/tasks', tag: 'Work', roles: ['admin', 'hr', 'project_manager', 'employee', 'intern'] },
  { label: 'Team Discussions', path: '/discussions', tag: 'Chat', roles: ['admin', 'hr', 'project_manager', 'employee', 'intern'] },
  { label: 'My Profile', path: '/profile', tag: 'Account', roles: ['admin', 'hr', 'project_manager', 'employee', 'intern'] },
  { label: 'Settings', path: '/settings', tag: 'System', roles: ['admin'] },
];

export default function NavSearch({ role = 'employee' }) {
  const router = useRouter();
  const box = useRef(null);
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState([]);
  const [studentHits, setStudentHits] = useState([]);
  const [open, setOpen] = useState(false);

  const isPrivileged = role === 'admin' || role === 'hr';

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2 || !isPrivileged) {
      setHits([]);
      setStudentHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const token = localStorage.getItem('token');
        const [empRes, stuRes] = await Promise.all([
          fetch(`/api/employees?search=${encodeURIComponent(term)}`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`/api/students?search=${encodeURIComponent(term)}`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        const [empData, stuData] = await Promise.all([empRes.json(), stuRes.json()]);
        setHits((empData.employees || []).slice(0, 5));
        setStudentHits((stuData.students || []).slice(0, 4));
        setOpen(true);
      } catch {
        setHits([]);
        setStudentHits([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, isPrivileged]);

  useEffect(() => {
    const close = (event) => {
      if (box.current && !box.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const matchedRoutes = query.trim()
    ? QUICK_ROUTES.filter((r) => (!r.roles || r.roles.includes(role)) && (r.label.toLowerCase().includes(query.trim().toLowerCase()) || r.tag.toLowerCase().includes(query.trim().toLowerCase()))).slice(0, 5)
    : [];

  const go = (path) => {
    setOpen(false);
    setQuery('');
    router.push(path);
  };

  return (
    <div ref={box} className="relative min-w-0 flex-1 md:max-w-md">
      <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" />
      </svg>
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => { if (query.trim().length >= 1) setOpen(true); }}
        placeholder={isPrivileged ? 'Search modules, people...' : 'Quick jump...'}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-14 text-[13px] text-slate-900 outline-none placeholder:text-slate-400 focus:bg-white focus:border-[#196B7A] focus:ring-2 focus:ring-[#196B7A]/15 transition"
      />
      <span className="pointer-events-none hidden sm:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
        ⌘K
      </span>

      {open && (matchedRoutes.length > 0 || hits.length > 0 || studentHits.length > 0 || query.trim().length >= 2) && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {matchedRoutes.length > 0 && (
            <div className="p-2 border-b border-slate-100">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#196B7A]">Modules</p>
              {matchedRoutes.map((r) => (
                <button key={r.path} type="button" onClick={() => go(r.path)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-teal-50 hover:text-[#196B7A] transition">
                  <span className="font-semibold">{r.label}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{r.tag}</span>
                </button>
              ))}
            </div>
          )}

          {hits.length > 0 && (
            <div className="p-2 border-b border-slate-100">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">Team & Interns</p>
              {hits.map((person) => (
                <button key={person.id} type="button" onClick={() => go(`/employees/${person.id}`)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50 transition">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#196B7A] to-[#0891b2] text-xs font-bold text-white">
                    {person.avatar ? <img src={person.avatar} alt="" className="h-full w-full object-cover" /> : (person.fullName || '?').charAt(0)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-900">{person.fullName}</span>
                    <span className="block truncate text-[11px] text-slate-500">{person.email}{person.phone ? ` · ${person.phone}` : ''}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {studentHits.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">Course Students</p>
              {studentHits.map((stu) => (
                <button key={stu.id} type="button" onClick={() => go('/students')}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-50 transition">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-900">{stu.fullName}</span>
                    <span className="block truncate text-[11px] text-slate-500">{stu.courseName} · {stu.mobileNumber}</span>
                  </span>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${stu.pendingAmount > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    {stu.pendingAmount > 0 ? `Due ₹${stu.pendingAmount}` : 'Paid'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedRoutes.length === 0 && hits.length === 0 && studentHits.length === 0 && (
            <p className="px-4 py-3 text-xs text-slate-500">No matches found for &ldquo;{query}&rdquo;</p>
          )}
        </div>
      )}
    </div>
  );
}
