'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { useAuthFetch } from '@/hooks/useAuthFetch';

export default function AssetsPage() {
  const [activeTab, setActiveTab] = useState('assets');
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const authFetch = useAuthFetch();

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'assets') {
        const res = await authFetch('/api/assets');
        if (res.ok) {
          const data = await res.json();
          setAssets(data.assets || []);
        }
      }
    } catch (error) {
      console.error('Error loading assets:', error);
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'assets', label: 'Assets' },
    { id: 'categories', label: 'Categories' },
    { id: 'assignments', label: 'Assignments' },
    { id: 'maintenance', label: 'Maintenance' },
  ];

  return (
    <Layout>
      <div className="space-y-6 animate-fadeIn">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Asset Management</h1>
          <p className="text-sm text-slate-400 mt-1">Track and manage company laptops, monitors, licenses & hardware</p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === tab.id ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="erp-card p-6">
          {loading ? (
            <div className="py-12 flex flex-col items-center">
              <div className="spinner" />
              <p className="mt-3 text-xs text-slate-400">Loading assets...</p>
            </div>
          ) : activeTab === 'assets' ? (
            assets.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-lg font-bold">No Assets Registered</p>
                <p className="text-sm text-slate-400 mt-1">Company hardware and software assets will appear here.</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {assets.map((asset) => (
                  <div key={asset.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{asset.name}</span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">{asset.asset_code}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{asset.category_name} · {asset.location || 'Office'}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-emerald-500/15 text-emerald-300 self-start sm:self-auto">
                      {asset.status}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="text-center py-10 text-sm text-slate-400">
              View asset {activeTab} inside the main Assets registry above.
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
