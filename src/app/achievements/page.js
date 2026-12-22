'use client';

import { useEffect, useMemo, useState } from 'react';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

export default function AchievementsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [achievements, setAchievements] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [formData, setFormData] = useState({
    employeeId: '',
    title: '',
    description: '',
    awardedOn: '',
    badgeColor: '#2a6f8a',
    points: 10
  });

  const isManager = user && (user.role === 'admin' || user.role === 'hr');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push('/login');
      return;
    }

    const parsedUser = JSON.parse(userData);
    setUser(parsedUser);
    loadAchievements();

    if (parsedUser.role === 'admin' || parsedUser.role === 'hr') {
      loadEmployees();
    } else {
      setLoading(false);
    }
  }, []);

  const loadAchievements = async (employeeFilter = '') => {
    try {
      const token = localStorage.getItem('token');
      const query = employeeFilter ? `?employee_id=${employeeFilter}` : '';
      const response = await fetch(`/api/achievements${query}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setAchievements(data.achievements || []);
      } else {
        toast.error(data.error || 'Failed to load achievements');
      }
    } catch (error) {
      console.error('Load achievements error', error);
      toast.error('Failed to load achievements');
    } finally {
      setLoading(false);
    }
  };

  const loadEmployees = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/employees', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setEmployees(data.employees || []);
      }
    } catch (error) {
      console.error('Load employees error', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title || !formData.awardedOn) {
      toast.error('Please fill in title and date');
      return;
    }

    try {
      setSubmitting(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/achievements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      if (data.success) {
        toast.success('Achievement added');
        setShowForm(false);
        setFormData({
          employeeId: '',
          title: '',
          description: '',
          awardedOn: '',
          badgeColor: '#2a6f8a',
          points: 10
        });
        await loadAchievements(filterEmployeeId);
      } else {
        toast.error(data.error || 'Failed to add achievement');
      }
    } catch (error) {
      toast.error('Failed to add achievement');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAchievements = useMemo(() => {
    if (!filterEmployeeId) return achievements;
    return achievements.filter((item) => String(item.employeeId) === String(filterEmployeeId));
  }, [achievements, filterEmployeeId]);

  if (loading || !user) {
    return <LogoLoader />;
  }

  return (
    <Layout user={user}>
      <div className="space-y-6 lg:space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.4em] text-codeat-gray/70">People</p>
            <h1 className="text-3xl font-bold text-codeat-silver">Achievements & Kudos</h1>
            <p className="text-codeat-gray mt-1">Celebrate contributions and highlight wins across the org.</p>
          </div>
          {isManager && (
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary text-xs self-start"
            >
              + Add Achievement
            </button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-3 erp-card p-5">
            <h3 className="text-lg font-bold text-slate-900">Summary &amp; Filters</h3>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500 mt-1">Recognition</p>
            {isManager && (
              <select
                value={filterEmployeeId}
                onChange={(e) => {
                  setFilterEmployeeId(e.target.value);
                  loadAchievements(e.target.value);
                }}
                className="input-field mt-4"
              >
                <option value="">All employees</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.fullName} ({employee.employeeId})
                  </option>
                ))}
              </select>
            )}
            <div className="mt-5 space-y-3 text-sm">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Total achievements</p>
                <p className="text-2xl font-extrabold text-slate-900">{achievements.length}</p>
              </div>
              {user?.employee?.id && (
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
                  <p className="text-xs text-[#196B7A] font-semibold">My Kudos Points</p>
                  <p className="text-2xl font-extrabold text-[#0f172a]">
                    {achievements.filter((a) => Number(a.employeeId) === Number(user.employee.id)).reduce((s, a) => s + Number(a.points || 0), 0)} pts
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Team members recognized</p>
                <p className="text-2xl font-extrabold text-[#196B7A]">
                  {new Set(achievements.map((item) => item.employeeId).filter(Boolean)).size}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-9 erp-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Recognition Feed</h2>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                {filteredAchievements.length} stories
              </span>
            </div>
            {filteredAchievements.length === 0 ? (
              <div className="mt-10 text-center text-slate-500 py-8">
                No achievements recorded yet.
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filteredAchievements.map((achievement) => (
                  <div
                    key={achievement.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-12 w-12 rounded-2xl border border-slate-200 shadow-sm"
                          style={{ backgroundColor: achievement.badgeColor || '#196B7A' }}
                        />
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500 font-semibold">Awarded to</p>
                          <p className="text-lg font-bold text-slate-900">
                            {achievement.employeeName || 'Team'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(achievement.awardedOn).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[#196B7A] text-3xl font-extrabold">{achievement.points || 0}</p>
                        <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-semibold">Points</p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <h3 className="text-lg font-bold text-slate-900">{achievement.title}</h3>
                      <p className="text-sm text-slate-600 mt-1">{achievement.description || 'No description provided.'}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                      <span>Posted by {achievement.createdByEmail || 'System'}</span>
                      {achievement.employeeId ? (
                        <span>ID #{achievement.employeeId}</span>
                      ) : (
                        <span>Company-wide recognition</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#196B7A]">NEW RECOGNITION</p>
                <h3 className="text-xl font-bold text-slate-900">Add Achievement</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-semibold text-codeat-silver">Employee</label>
                  <select
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    className="input-field mt-2"
                  >
                    <option value="">Company wide</option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.fullName} ({employee.employeeId})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-semibold text-codeat-silver">Awarded On *</label>
                  <input
                    type="date"
                    value={formData.awardedOn}
                    onChange={(e) => setFormData({ ...formData, awardedOn: e.target.value })}
                    className="input-field mt-2"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-semibold text-codeat-silver">Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="input-field mt-2"
                  placeholder="e.g. Culture Champion"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-codeat-silver">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input-field mt-2"
                  rows={4}
                  placeholder="Tell everyone why they deserve it..."
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-semibold text-codeat-silver">Badge Color</label>
                  <input
                    type="color"
                    value={formData.badgeColor}
                    onChange={(e) => setFormData({ ...formData, badgeColor: e.target.value })}
                    className="mt-2 h-12 w-full rounded-2xl border border-white/10 bg-transparent p-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold text-codeat-silver">Points</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.points}
                    onChange={(e) => setFormData({ ...formData, points: Number(e.target.value) })}
                    className="input-field mt-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs"
                >
                  {submitting ? 'Saving...' : 'Publish Achievement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}


