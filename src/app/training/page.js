'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { useAuthFetch } from '@/hooks/useAuthFetch';
import toast from 'react-hot-toast';

export default function TrainingPage() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [certifications, setCertifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCertModal, setShowCertModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [certForm, setCertForm] = useState({
    certification_name: '',
    issuing_organization: '',
    certification_number: '',
    issue_date: new Date().toISOString().split('T')[0],
    expiry_date: '',
    credential_url: '',
    skills_acquired: '',
  });
  const authFetch = useAuthFetch();

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'courses') {
        const res = await authFetch('/api/training/courses');
        if (res.ok) {
          const data = await res.json();
          setCourses(data.courses || []);
        }
      } else if (activeTab === 'certifications') {
        const res = await authFetch('/api/training/certifications');
        if (res.ok) {
          const data = await res.json();
          setCertifications(data.certifications || []);
        }
      }
    } catch (error) {
      console.error('Error loading training data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddCert = async (e) => {
    e.preventDefault();
    const empId = user?.employee?.id;
    if (!empId) { toast.error('Employee profile required'); return; }
    setSaving(true);
    try {
      const res = await authFetch('/api/training/certifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...certForm, employee_id: empId }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Certification logged');
        setShowCertModal(false);
        setCertForm({
          certification_name: '', issuing_organization: '', certification_number: '',
          issue_date: new Date().toISOString().split('T')[0], expiry_date: '', credential_url: '', skills_acquired: '',
        });
        setActiveTab('certifications');
        loadData();
      } else {
        toast.error(data.error || 'Could not save certification');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout user={user}>
      <div className="space-y-6 animate-fadeIn">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Internal Training &amp; Certifications</h1>
            <p className="text-sm text-slate-500 mt-1">Upskilling modules, earned certificates &amp; skill records</p>
          </div>
          {user?.employee?.id && (
            <button onClick={() => setShowCertModal(true)} className="btn-primary text-xs self-start">
              + Add Certification
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'courses', label: 'Training Modules' },
            { id: 'certifications', label: 'Certifications' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === tab.id
                  ? 'bg-[#0f172a] text-white shadow'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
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
              <p className="mt-3 text-xs text-slate-500">Loading training data...</p>
            </div>
          ) : activeTab === 'courses' ? (
            courses.length === 0 ? (
              <p className="text-center py-10 text-sm text-slate-500">No internal training courses available yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {courses.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <h3 className="font-bold text-slate-900">{c.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{c.description}</p>
                    <span className="inline-block mt-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-teal-50 text-[#196B7A] border border-teal-200">{c.status}</span>
                  </div>
                ))}
              </div>
            )
          ) : certifications.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-sm font-semibold text-slate-700">No certifications recorded yet.</p>
              {user?.employee?.id && (
                <button onClick={() => setShowCertModal(true)} className="btn-secondary text-xs">Add Your First Certification</button>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {certifications.map((cert) => (
                <div key={cert.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div>
                    <p className="font-bold text-slate-900">{cert.certification_name || cert.name}</p>
                    <p className="text-xs text-slate-500">
                      {cert.issuing_organization}
                      {cert.issue_date ? ` · Issued ${new Date(cert.issue_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                    </p>
                    {cert.skills_acquired && <p className="text-xs text-[#196B7A] font-medium mt-1">Skills: {cert.skills_acquired}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      cert.verification_status === 'verified' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}>{cert.verification_status || cert.status}</span>
                    {cert.credential_url && (
                      <a href={cert.credential_url} target="_blank" rel="noreferrer" className="btn-secondary text-xs py-1 px-2.5">Verify →</a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showCertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Add Certification</h2>
              <button type="button" onClick={() => setShowCertModal(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold">✕</button>
            </div>
            <form onSubmit={handleAddCert} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Certification Name *</label>
                <input required value={certForm.certification_name} onChange={(e) => setCertForm({ ...certForm, certification_name: e.target.value })} className="input-field" placeholder="e.g. React Developer / AWS Cloud Practitioner" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Issuing Organization *</label>
                  <input required value={certForm.issuing_organization} onChange={(e) => setCertForm({ ...certForm, issuing_organization: e.target.value })} className="input-field" placeholder="Coursera / Meta / Google" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Credential ID</label>
                  <input value={certForm.certification_number} onChange={(e) => setCertForm({ ...certForm, certification_number: e.target.value })} className="input-field" placeholder="Optional ID" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Date *</label>
                  <input type="date" required value={certForm.issue_date} onChange={(e) => setCertForm({ ...certForm, issue_date: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expiry Date</label>
                  <input type="date" value={certForm.expiry_date} onChange={(e) => setCertForm({ ...certForm, expiry_date: e.target.value })} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Credential URL</label>
                <input value={certForm.credential_url} onChange={(e) => setCertForm({ ...certForm, credential_url: e.target.value })} className="input-field" placeholder="https://..." />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Skills Acquired</label>
                <input value={certForm.skills_acquired} onChange={(e) => setCertForm({ ...certForm, skills_acquired: e.target.value })} className="input-field" placeholder="Next.js, SQL, API Design" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowCertModal(false)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">{saving ? 'Saving…' : 'Save Certification'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
