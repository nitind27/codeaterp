'use client';

import { useEffect, useMemo, useState } from 'react';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import { Pager, usePageSlice } from '../../components/TableKit';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

const fieldClass = 'input-field mt-1';

const fmt = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const dayBits = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { day: '—', month: '' };
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: date.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
  };
};

export default function HolidaysPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const [when, setWhen] = useState('all');
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    startDate: '',
    endDate: '',
    description: '',
    isOptional: false
  });

  const isManager = user && (user.role === 'admin' || user.role === 'hr');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push('/login');
      return;
    }

    setUser(JSON.parse(userData));
    loadHolidays();
  }, []);

  const loadHolidays = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/holidays', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setHolidays(data.holidays || []);
      } else {
        toast.error(data.error || 'Failed to load holidays');
      }
    } catch (error) {
      console.error('Load holidays error', error);
      toast.error('Failed to load holidays');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.startDate || !formData.endDate) {
      toast.error('Please fill in required fields');
      return;
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      toast.error('End date cannot be before start date');
      return;
    }

    try {
      setSubmitting(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/holidays', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      if (data.success) {
        toast.success('Holiday added');
        setShowForm(false);
        setFormData({
          title: '',
          startDate: '',
          endDate: '',
          description: '',
          isOptional: false
        });
        await loadHolidays();
      } else {
        toast.error(data.error || 'Failed to add holiday');
      }
    } catch (error) {
      toast.error('Failed to add holiday');
    } finally {
      setSubmitting(false);
    }
  };

  const upcomingHolidays = useMemo(() => {
    const now = new Date();
    return holidays.filter((holiday) => new Date(holiday.endDate) >= now);
  }, [holidays]);

  const archive = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    return holidays.filter((holiday) => {
      const hit = !q || `${holiday.title} ${holiday.description || ''}`.toLowerCase().includes(q);
      const kindOk = kind === 'all' || (kind === 'optional' ? holiday.isOptional : !holiday.isOptional);
      const past = new Date(holiday.endDate) < now;
      const whenOk = when === 'all' || (when === 'past' ? past : !past);
      return hit && kindOk && whenOk;
    });
  }, [holidays, search, kind, when]);

  const holidayPager = usePageSlice(archive, 6, `${search}|${kind}|${when}|${archive.length}`);
  const optionalCount = holidays.filter((holiday) => holiday.isOptional).length;
  const nextHoliday = upcomingHolidays[0];

  if (loading || !user) {
    return <LogoLoader />;
  }

  return (
    <Layout user={user}>
      <div className="space-y-6">
        <section className="erp-card-dark relative overflow-hidden">
          <div className="relative flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="w-16 h-16 p-1.5 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shadow flex-shrink-0">
                <img src="/letterhead/top.png" alt="Codeat Infotech" className="h-full w-full object-contain drop-shadow" />
              </div>
              <div className="hidden h-14 w-px bg-white/20 sm:block" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-cyan-300">Company Calendar</p>
                <h1 className="mt-1 text-3xl font-extrabold text-white sm:text-4xl">
                  Holiday Planner
                </h1>
                <p className="mt-1 max-w-xl text-sm text-slate-300">
                  Official breaks and optional days for the Codeat team.
                </p>
              </div>
            </div>
            {isManager && (
              <button
                onClick={() => setShowForm(true)}
                className="px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold shadow transition sm:w-auto"
              >
                + Add Holiday
              </button>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: 'Recorded', value: holidays.length, hint: 'All company holidays' },
            { label: 'Optional', value: optionalCount, hint: 'Employees may choose' },
            { label: 'Next up', value: nextHoliday ? dayBits(nextHoliday.startDate).day : '—', hint: nextHoliday ? nextHoliday.title : 'Nothing scheduled' },
          ].map((stat) => (
            <div key={stat.label} className="erp-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#196B7A]">{stat.label}</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{stat.value}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{stat.hint}</p>
            </div>
          ))}
        </section>

        <section className="erp-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">Upcoming Holidays</h2>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-[#196B7A]">
              {upcomingHolidays.length}
            </span>
          </div>
          {upcomingHolidays.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center">
              <p className="font-semibold text-slate-800">No upcoming holidays recorded</p>
              <p className="mt-1 text-sm text-slate-500">New dates will appear here once they are added.</p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
              {upcomingHolidays.map((holiday) => {
                const bits = dayBits(holiday.startDate);
                return (
                  <article key={holiday.id} className="flex gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex h-16 w-16 flex-shrink-0 flex-col items-center justify-center rounded-2xl bg-[#0f172a] text-white shadow">
                      <span className="text-lg font-bold leading-none">{bits.day}</span>
                      <span className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-cyan-300">{bits.month}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-base font-bold text-slate-900">{holiday.title}</h3>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${holiday.isOptional ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-teal-50 text-[#196B7A] border-teal-200'}`}>
                          {holiday.isOptional ? 'Optional' : 'Official'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{holiday.description || 'Company holiday'}</p>
                      <p className="mt-2 text-xs font-medium text-slate-500">
                        {fmt(holiday.startDate)} – {fmt(holiday.endDate)} · {holiday.totalDays} {Number(holiday.totalDays) === 1 ? 'day' : 'days'}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="erp-card overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Holiday Archive</h2>
              <p className="text-xs text-slate-500">{holidayPager.total} matching records</p>
            </div>
            <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-3">
              <input value={search} onChange={(e) => setSearch(e.target.value)} className="input-field sm:w-48" placeholder="Search holiday" />
              <select value={kind} onChange={(e) => setKind(e.target.value)} className="input-field">
                <option value="all">All types</option>
                <option value="official">Official</option>
                <option value="optional">Optional</option>
              </select>
              <select value={when} onChange={(e) => setWhen(e.target.value)} className="input-field">
                <option value="all">All dates</option>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </select>
            </div>
          </div>

          {archive.length === 0 ? (
            <div className="px-6 py-14 text-center text-slate-500">No holidays match these filters.</div>
          ) : (
            <>
              <div className="hidden md:block table-container">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="px-6 py-3">Holiday</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-6 py-3">Added by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {holidayPager.rows.map((holiday) => (
                      <tr key={`archive-${holiday.id}`}>
                        <td className="px-6 py-4">
                          <p className="font-bold text-slate-900">{holiday.title}</p>
                          <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">{holiday.description || 'No details'}</p>
                        </td>
                        <td className="px-4 py-4 text-slate-700 text-xs">{fmt(holiday.startDate)} – {fmt(holiday.endDate)}</td>
                        <td className="px-4 py-4 font-bold text-slate-900">{holiday.totalDays}</td>
                        <td className="px-4 py-4">
                          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${holiday.isOptional ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-teal-50 text-[#196B7A] border-teal-200'}`}>
                            {holiday.isOptional ? 'Optional' : 'Official'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500">{holiday.createdByEmail || 'System'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3 p-4 md:hidden">
                {holidayPager.rows.map((holiday) => (
                  <article key={`m-${holiday.id}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-bold text-slate-900">{holiday.title}</h3>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${holiday.isOptional ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-teal-50 text-[#196B7A] border-teal-200'}`}>
                        {holiday.isOptional ? 'Optional' : 'Official'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{holiday.description || 'No details'}</p>
                    <p className="mt-2 text-xs text-slate-500">{fmt(holiday.startDate)} – {fmt(holiday.endDate)} · {holiday.totalDays} days</p>
                  </article>
                ))}
              </div>
              <Pager {...holidayPager} />
            </>
          )}
        </section>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#196B7A]">New Entry</p>
                <h3 className="text-xl font-bold text-slate-900">Add Company Holiday</h3>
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
              <div>
                <label className="text-xs font-semibold text-slate-700">Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className={fieldClass}
                  placeholder="Diwali break"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Start Date *</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className={fieldClass}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">End Date *</label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className={fieldClass}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className={fieldClass}
                  rows={3}
                  placeholder="What the team should know"
                />
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isOptional}
                  onChange={(e) => setFormData({ ...formData, isOptional: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-[#196B7A]"
                />
                <span className="text-sm text-slate-700">Optional holiday. Team members can choose whether to take it.</span>
              </label>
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
                  {submitting ? 'Saving...' : 'Save Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
