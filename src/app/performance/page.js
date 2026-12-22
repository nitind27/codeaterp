'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { useAuthFetch } from '@/hooks/useAuthFetch';
import toast from 'react-hot-toast';

export default function PerformancePage() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('goals');
  const [reviews, setReviews] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [goalForm, setGoalForm] = useState({
    title: '',
    description: '',
    category: 'individual',
    priority: 'medium',
    target_value: '',
    unit: '%',
    due_date: '',
  });
  const [updateGoal, setUpdateGoal] = useState(null);
  const [progressForm, setProgressForm] = useState({ progress_percentage: 50, notes: '' });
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
      if (activeTab === 'reviews') {
        const res = await authFetch('/api/performance/reviews');
        if (res.ok) {
          const data = await res.json();
          setReviews(data.reviews || []);
        }
      } else if (activeTab === 'goals') {
        const res = await authFetch('/api/performance/goals');
        if (res.ok) {
          const data = await res.json();
          setGoals(data.goals || []);
        }
      }
    } catch (error) {
      console.error('Error loading performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    const empId = user?.employee?.id;
    if (!empId) { toast.error('Employee profile required to add a goal'); return; }
    setSaving(true);
    try {
      const res = await authFetch('/api/performance/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...goalForm, employee_id: empId }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Goal added to your OKRs');
        setShowGoalModal(false);
        setGoalForm({ title: '', description: '', category: 'individual', priority: 'medium', target_value: '', unit: '%', due_date: '' });
        loadData();
      } else {
        toast.error(data.error || 'Could not add goal');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProgress = async (e) => {
    e.preventDefault();
    if (!updateGoal) return;
    setSaving(true);
    try {
      const pct = Math.min(100, Math.max(0, Number(progressForm.progress_percentage || 0)));
      const res = await authFetch(`/api/performance/goals/${updateGoal.id}/updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress_percentage: pct, notes: progressForm.notes }),
      });
      if (res.ok) {
        if (pct >= 100) {
          await authFetch(`/api/performance/goals/${updateGoal.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'completed', progress_percentage: 100 }),
          });
        }
        toast.success('Goal progress updated');
        setUpdateGoal(null);
        loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Failed to update progress');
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
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Performance &amp; OKRs</h1>
            <p className="text-sm text-slate-500 mt-1">Track appraisals, personal goals, progress updates &amp; KPIs</p>
          </div>
          {user?.employee?.id && (
            <button onClick={() => setShowGoalModal(true)} className="btn-primary text-xs self-start">
              + Add Goal / OKR
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'goals', label: 'Goals & Objectives' },
            { id: 'reviews', label: 'Performance Reviews' },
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
              <p className="mt-3 text-xs text-slate-500">Loading performance data...</p>
            </div>
          ) : activeTab === 'reviews' ? (
            reviews.length === 0 ? (
              <p className="text-center py-10 text-sm text-slate-500">No performance reviews scheduled yet.</p>
            ) : (
              <div className="grid gap-3">
                {reviews.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-slate-900">{r.first_name} {r.last_name}</p>
                      <p className="text-xs text-slate-500">{r.cycle_name} · Overall: {r.overall_rating || 'Pending'}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-teal-50 text-[#196B7A] border border-teal-200">{r.status}</span>
                  </div>
                ))}
              </div>
            )
          ) : goals.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-sm font-semibold text-slate-700">No goals recorded yet.</p>
              {user?.employee?.id && (
                <button onClick={() => setShowGoalModal(true)} className="btn-secondary text-xs">Create Your First Goal</button>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {goals.map((g) => {
                const pct = Number(g.progress_percentage ?? g.progress ?? 0);
                return (
                  <div key={g.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900">{g.title}</p>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-slate-200 text-slate-700">{g.priority}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${g.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>{g.status}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{g.description || 'Goal'}</p>
                      <div className="mt-2 h-2 w-full max-w-md rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-[#196B7A] rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-extrabold text-emerald-700">{pct}%</span>
                      <button
                        type="button"
                        onClick={() => { setUpdateGoal(g); setProgressForm({ progress_percentage: pct, notes: '' }); }}
                        className="btn-secondary text-xs py-1.5 px-3"
                      >
                        Update Progress
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Add Goal / OKR</h2>
              <button type="button" onClick={() => setShowGoalModal(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold">✕</button>
            </div>
            <form onSubmit={handleCreateGoal} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Goal Title *</label>
                <input required value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} className="input-field" placeholder="Complete Next.js Dashboard Module" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea value={goalForm.description} onChange={(e) => setGoalForm({ ...goalForm, description: e.target.value })} className="input-field" rows={3} placeholder="Key deliverables & measurable outcome" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select value={goalForm.priority} onChange={(e) => setGoalForm({ ...goalForm, priority: e.target.value })} className="input-field">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target Due Date</label>
                  <input type="date" value={goalForm.due_date} onChange={(e) => setGoalForm({ ...goalForm, due_date: e.target.value })} className="input-field" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowGoalModal(false)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">{saving ? 'Saving…' : 'Create Goal'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {updateGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Update Progress</h2>
              <button type="button" onClick={() => setUpdateGoal(null)} className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold">✕</button>
            </div>
            <form onSubmit={handleUpdateProgress} className="p-6 space-y-4">
              <p className="text-sm font-semibold text-slate-800">{updateGoal.title}</p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Completion ({progressForm.progress_percentage}%)</label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progressForm.progress_percentage}
                  onChange={(e) => setProgressForm({ ...progressForm, progress_percentage: e.target.value })}
                  className="w-full accent-[#196B7A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Progress Note</label>
                <textarea value={progressForm.notes} onChange={(e) => setProgressForm({ ...progressForm, notes: e.target.value })} className="input-field" rows={3} placeholder="What milestones did you finish?" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setUpdateGoal(null)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">{saving ? 'Saving…' : 'Save Progress'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
