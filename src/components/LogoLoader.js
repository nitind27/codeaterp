'use client';

import { useLayoutEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Layout from './Layout';

function SpinnerCore({ compact = false }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5">
      <div className={`relative ${compact ? 'w-14 h-14' : 'w-20 h-20'} flex items-center justify-center`}>
        <div className="absolute inset-0 rounded-full border-4 border-slate-200 border-t-[#196B7A] animate-spin" />
        <div className={`${compact ? 'w-10 h-10 rounded-xl p-1' : 'w-13 h-13 rounded-2xl p-1.5'} bg-[#0f172a] shadow-md border border-slate-700 flex items-center justify-center`}>
          <img src="/letterhead/top.png" alt="Codeat Infotech" className="w-full h-full object-contain" />
        </div>
      </div>
      <div className="text-center">
        <p className={`${compact ? 'text-base' : 'text-xl'} font-extrabold tracking-tight text-slate-900`}>
          Codeat <span className="text-[#196B7A]">Infotech</span>
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-400 mt-1">
          Loading ERP Workspace
        </p>
      </div>
    </div>
  );
}

export default function LogoLoader() {
  const pathname = usePathname();
  const [savedUser, setSavedUser] = useState(null);
  const [checked, setChecked] = useState(false);

  useLayoutEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      const token = localStorage.getItem('token');
      if (raw && token && pathname !== '/login' && pathname !== '/register') {
        setSavedUser(JSON.parse(raw));
      }
    } catch {}
    setChecked(true);
  }, [pathname]);

  if (checked && savedUser) {
    return (
      <Layout user={savedUser}>
        <div className="min-h-[65vh] flex items-center justify-center">
          <SpinnerCore compact />
        </div>
      </Layout>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#f4f7fb]">
      <SpinnerCore />
    </div>
  );
}
