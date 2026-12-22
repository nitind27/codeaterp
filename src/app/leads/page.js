'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';
import { formatINR, formatDateReadable } from '../../../lib/pdfReceipts';

const STAGES = ['new', 'contacted', 'proposal', 'negotiation', 'won', 'lost'];

export default function LeadsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stageFilter, setStageFilter] = useState('');
  const [form, setForm] = useState({
    leadType: 'Project',
    name: '',
    companyOrCollege: '',
    phone: '',
    email: '',
    source: 'Website',
    stage: 'new',
    expectedValue: '',
    followUpDate: '',
    notes: '',
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    if (!['admin', 'hr', 'project_manager'].includes(parsed.role)) { router.push('/dashboard'); return; }
    setUser(parsed);
    loadLeads();
  }, []);

  const loadLeads = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/leads', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setLeads(data.leads || []);
    } catch {
      toast.error('Failed to load CRM leads');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Lead added');
        setShowModal(false);
        setForm({ leadType: 'Project', name: '', companyOrCollege: '', phone: '', email: '', source: 'Website', stage: 'new', expectedValue: '', followUpDate: '', notes: '' });
        loadLeads();
      } else toast.error(data.error || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  const updateStage = async (id, stage) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/leads/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ stage }),
    });
    const data = await res.json();
    if (data.success) {
      toast.success(`Moved to ${stage}`);
      loadLeads();
    }
  };

  const convertToStudent = async (lead) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/leads/${lead.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'convert_student', totalFees: lead.expectedValue }),
    });
    const data = await res.json();
    if (data.success) {
      toast.success(data.message);
      loadLeads();
    } else toast.error(data.error || 'Failed');
  };

  if (loading || !user) return <LogoLoader />;

  const filtered = stageFilter ? leads.filter((l) => l.stage === stageFilter) : leads;
  const pipelineValue = leads.filter((l) => l.stage !== 'lost').reduce((s, l) => s + l.expectedValue, 0);
  const wonValue = leads.filter((l) => l.stage === 'won').reduce((s, l) => s + l.expectedValue, 0);

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">CRM Leads & Inquiries</h1>
            <p className="text-sm text-slate-400 mt-1">Manage Software Project Deals, Student Course Inquiries & Follow-ups</p>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-primary text-xs self-start">+ Add Lead</button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Active Leads</p>
            <p className="text-2xl font-extrabold mt-1">{leads.filter((l) => !['won', 'lost'].includes(l.stage)).length}</p>
          </div>
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Pipeline Value</p>
            <p className="text-2xl font-extrabold text-cyan-300 mt-1">{formatINR(pipelineValue)}</p>
          </div>
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Won Revenue</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">{formatINR(wonValue)}</p>
          </div>
          <div className="erp-card p-5">
            <p className="text-xs uppercase font-semibold text-slate-400">Conversion</p>
            <p className="text-2xl font-extrabold mt-1">
              {leads.length ? Math.round((leads.filter((l) => l.stage === 'won').length / leads.length) * 100) : 0}%
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setStageFilter('')} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${!stageFilter ? 'bg-cyan-500 text-white' : 'btn-secondary'}`}>All ({leads.length})</button>
          {STAGES.map((st) => (
            <button key={st} onClick={() => setStageFilter(st)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize ${stageFilter === st ? 'bg-cyan-500 text-white' : 'btn-secondary'}`}>
              {st} ({leads.filter((l) => l.stage === st).length})
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((l) => (
            <div key={l.id} className="erp-card p-5 card-hover flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-500/15 text-indigo-300">{l.leadType}</span>
                  <select
                    value={l.stage}
                    onChange={(e) => updateStage(l.id, e.target.value)}
                    className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[11px] font-semibold text-cyan-300"
                  >
                    {STAGES.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
                  </select>
                </div>
                <h3 className="text-base font-bold mt-2.5">{l.name}</h3>
                {l.companyOrCollege && <p className="text-xs text-slate-400">{l.companyOrCollege}</p>}
                <p className="text-xs text-slate-400 mt-1">{l.phone || '—'} {l.email ? `· ${l.email}` : ''}</p>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-emerald-400">{formatINR(l.expectedValue)}</span>
                  <span className="text-slate-400">Follow-up: {formatDateReadable(l.followUpDate)}</span>
                </div>
                {l.notes && <p className="text-xs text-slate-400 mt-2 line-clamp-2">{l.notes}</p>}
              </div>

              {l.leadType === 'Student' && !l.convertedId && (
                <button onClick={() => convertToStudent(l)} className="btn-secondary text-xs py-1.5">
                  🎓 Convert to Student
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="erp-card w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Add CRM Lead</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white text-xl">&times;</button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Lead Type</label>
                  <select value={form.leadType} onChange={(e) => setForm({ ...form, leadType: e.target.value })} className="input-field">
                    <option value="Project">Client Project</option>
                    <option value="Student">Student Admission</option>
                    <option value="Partnership">Partnership</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Name *</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Company / College</label>
                  <input value={form.companyOrCollege} onChange={(e) => setForm({ ...form, companyOrCollege: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Phone</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Expected Value (₹)</label>
                  <input type="number" value={form.expectedValue} onChange={(e) => setForm({ ...form, expectedValue: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Source</label>
                  <input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Follow-up Date</label>
                  <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Notes</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">Save Lead</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
