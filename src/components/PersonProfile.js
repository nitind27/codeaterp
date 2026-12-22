'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const formatSize = (bytes) => {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export default function PersonProfile({ employeeId, viewer }) {
  const fileRef = useRef(null);
  const docRef = useRef(null);
  const [employee, setEmployee] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [ownPassword, setOwnPassword] = useState({ current: '', next: '', confirm: '' });
  const [docTitle, setDocTitle] = useState('');
  const [preview, setPreview] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    phone: '',
    date_of_birth: '',
    gender: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    postal_code: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
  });

  const isAdmin = viewer?.role === 'admin';
  const isHr = viewer?.role === 'hr';
  const isSelf = Number(viewer?.employee?.id) === Number(employeeId);

  const load = async () => {
    const [profileRes, docsRes] = await Promise.all([
      fetch(`/api/employees/${employeeId}`, { headers: authHeaders() }),
      fetch(`/api/employees/${employeeId}/documents`, { headers: authHeaders() }),
    ]);
    const profile = await profileRes.json();
    const docs = await docsRes.json();
    if (!profile.success) throw new Error(profile.error || 'Could not open this profile');
    setEmployee(profile.employee);
    setDocuments(docs.documents || []);
  };

  useEffect(() => {
    if (!employeeId) { setLoading(false); return; }
    load().catch((error) => toast.error(error.message)).finally(() => setLoading(false));
  }, [employeeId]);

  const uploadPhoto = async (file) => {
    if (!file) return;
    setBusy('photo');
    try {
      const body = new FormData();
      body.append('photo', file);
      const res = await fetch(`/api/employees/${employeeId}/photo`, { method: 'POST', headers: authHeaders(), body });
      const data = await res.json();
      if (!data.success) { toast.error(data.error || 'Photo upload failed'); return; }
      setEmployee((prev) => ({ ...prev, avatar: `${data.avatar}?t=${Date.now()}` }));
      toast.success('Photo updated');
    } catch {
      toast.error('Photo upload failed');
    } finally {
      setBusy('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const saveAdminPassword = async (e) => {
    e.preventDefault();
    setBusy('password');
    try {
      const res = await fetch(`/api/employees/${employeeId}/password`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = await res.json();
      if (!data.success) { toast.error(data.error || 'Could not update password'); return; }
      setEmployee((prev) => ({ ...prev, loginPassword: data.loginPassword }));
      setAdminPassword('');
      toast.success('Password updated');
    } catch {
      toast.error('Could not update password');
    } finally {
      setBusy('');
    }
  };

  const saveOwnPassword = async (e) => {
    e.preventDefault();
    if (ownPassword.next !== ownPassword.confirm) { toast.error('New passwords do not match'); return; }
    setBusy('password');
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: ownPassword.current, newPassword: ownPassword.next }),
      });
      const data = await res.json();
      if (!data.success) { toast.error(data.error || 'Could not change password'); return; }
      setOwnPassword({ current: '', next: '', confirm: '' });
      toast.success('Password changed');
    } catch {
      toast.error('Could not change password');
    } finally {
      setBusy('');
    }
  };

  const uploadDocument = async (e) => {
    e.preventDefault();
    const file = docRef.current?.files?.[0];
    if (!file) { toast.error('Choose a PDF'); return; }
    setBusy('doc');
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('title', docTitle);
      const res = await fetch(`/api/employees/${employeeId}/documents`, { method: 'POST', headers: authHeaders(), body });
      const data = await res.json();
      if (!data.success) { toast.error(data.error || 'Upload failed'); return; }
      setDocuments((prev) => [data.document, ...prev]);
      setDocTitle('');
      if (docRef.current) docRef.current.value = '';
      toast.success('Document uploaded');
    } catch {
      toast.error('Upload failed');
    } finally {
      setBusy('');
    }
  };

  const downloadDocument = async (doc) => {
    try {
      const res = await fetch(`/api/employees/${employeeId}/documents/${doc.id}`, { headers: authHeaders() });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Download failed');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.fileName || `${doc.title}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Download failed');
    }
  };

  const removeDocument = async (doc) => {
    if (!window.confirm(`Remove ${doc.title}?`)) return;
    const res = await fetch(`/api/employees/${employeeId}/documents/${doc.id}`, { method: 'DELETE', headers: authHeaders() });
    const data = await res.json();
    if (!data.success) { toast.error(data.error || 'Could not remove document'); return; }
    setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    toast.success('Document removed');
  };

  const openEditDetails = () => {
    if (!employee) return;
    setEditForm({
      phone: employee.phone || '',
      date_of_birth: employee.dateOfBirth ? String(employee.dateOfBirth).slice(0, 10) : '',
      gender: employee.gender || '',
      address: employee.address || '',
      city: employee.city || '',
      state: employee.state || '',
      country: employee.country || 'India',
      postal_code: employee.postalCode || '',
      emergency_contact_name: employee.emergencyContactName || '',
      emergency_contact_phone: employee.emergencyContactPhone || '',
    });
    setShowEditModal(true);
  };

  const saveEditDetails = async (e) => {
    e.preventDefault();
    setBusy('details');
    try {
      const payload = {
        phone: editForm.phone || null,
        date_of_birth: editForm.date_of_birth || null,
        gender: editForm.gender || null,
        address: editForm.address || null,
        city: editForm.city || null,
        state: editForm.state || null,
        country: editForm.country || 'India',
        postal_code: editForm.postal_code || null,
        emergency_contact_name: editForm.emergency_contact_name || null,
        emergency_contact_phone: editForm.emergency_contact_phone || null,
      };
      const res = await fetch(`/api/employees/${employeeId}`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) { toast.error(data.error || 'Could not update profile'); return; }
      toast.success('Profile details updated');
      setShowEditModal(false);
      await load();
    } catch {
      toast.error('Could not update profile');
    } finally {
      setBusy('');
    }
  };

  if (loading) {
    return <div className="erp-card p-10 text-center text-slate-500">Opening profile…</div>;
  }
  if (!employee) {
    return <div className="erp-card p-10 text-center text-slate-500">This profile is not available.</div>;
  }

  const fields = [
    ['Employee ID', employee.employeeId],
    ['Email', employee.email],
    ['Phone', employee.phone],
    ['Role', employee.role?.replace('_', ' ')],
    ['Department', employee.department],
    ['Designation', employee.designation],
    ['Employment', employee.employmentType?.replace('_', ' ')],
    ['Joining', formatDate(employee.joiningDate)],
    ['Date of birth', formatDate(employee.dateOfBirth)],
    ['Gender', employee.gender],
    ['City', employee.city],
    ['State', employee.state],
    ['Country', employee.country],
    ['Postal Code', employee.postalCode],
    ['Manager', employee.managerName],
    ['Attendance', employee.remoteAttendance ? 'Anywhere' : 'Office only'],
    ['Emergency Contact', employee.emergencyContactName],
    ['Emergency Phone', employee.emergencyContactPhone],
  ];

  return (
    <div className="space-y-6">
      <section className="erp-card-dark overflow-hidden">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="relative mx-auto h-36 w-36 flex-shrink-0 sm:mx-0">
            <button type="button" onClick={() => employee.avatar && setPreview(true)}
              className="h-36 w-36 overflow-hidden rounded-2xl border-2 border-white/25 bg-slate-900 shadow-lg">
              {employee.avatar ? (
                <img src={employee.avatar} alt={employee.fullName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0f172a] to-[#196B7A] text-5xl font-bold text-white">
                  {(employee.fullName || 'U').charAt(0)}
                </div>
              )}
            </button>
            {(isSelf || isAdmin || isHr) && (
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy === 'photo'}
                className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-900 shadow-lg hover:bg-slate-100 disabled:opacity-60">
                {busy === 'photo' ? 'Uploading…' : 'Upload photo'}
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
          </div>

          <div className="min-w-0 flex-1 text-center sm:pt-0 sm:text-left">
            <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-300 font-bold">Profile</p>
            <h1 className="mt-1 truncate text-3xl font-extrabold text-white">{employee.fullName || 'Unnamed'}</h1>
            <p className="mt-1 text-slate-300 text-sm">{employee.designation || employee.role}{employee.department ? ` · ${employee.department}` : ''}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white">{employee.employeeId}</span>
              <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${employee.isActive ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-200' : 'border-rose-300/40 bg-rose-500/20 text-rose-200'}`}>
                {employee.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>

          {(isSelf || isAdmin || isHr) && (
            <div className="flex justify-center sm:justify-end">
              <button
                type="button"
                onClick={openEditDetails}
                className="px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold shadow transition"
              >
                Edit My Details
              </button>
            </div>
          )}
        </div>
      </section>

      {preview && employee.avatar && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4" onClick={() => setPreview(false)}>
          <button type="button" className="absolute right-4 top-4 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white">Close</button>
          <img src={employee.avatar} alt={employee.fullName} className="max-h-[92vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 flex-shrink-0">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Edit Personal & Contact Details</h2>
                <p className="text-xs text-slate-500">Keep your phone, address, DOB & emergency contact up to date</p>
              </div>
              <button type="button" onClick={() => setShowEditModal(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold">✕</button>
            </div>
            <form onSubmit={saveEditDetails} className="flex flex-col flex-1 min-h-0">
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                    <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="input-field" placeholder="+91 98765 43210" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                    <input type="date" value={editForm.date_of_birth} onChange={(e) => setEditForm({ ...editForm, date_of_birth: e.target.value })} className="input-field" max={new Date().toISOString().split('T')[0]} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                    <select value={editForm.gender} onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })} className="input-field">
                      <option value="">Select</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address</label>
                  <input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} className="input-field" placeholder="House/Flat, Street, Area" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                    <input value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} className="input-field" placeholder="Surat" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                    <input value={editForm.state} onChange={(e) => setEditForm({ ...editForm, state: e.target.value })} className="input-field" placeholder="Gujarat" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                    <input value={editForm.country} onChange={(e) => setEditForm({ ...editForm, country: e.target.value })} className="input-field" placeholder="India" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Postal Code</label>
                    <input value={editForm.postal_code} onChange={(e) => setEditForm({ ...editForm, postal_code: e.target.value })} className="input-field" placeholder="394210" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact Name</label>
                    <input value={editForm.emergency_contact_name} onChange={(e) => setEditForm({ ...editForm, emergency_contact_name: e.target.value })} className="input-field" placeholder="Parent / Guardian / Spouse" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact Phone</label>
                    <input value={editForm.emergency_contact_phone} onChange={(e) => setEditForm({ ...editForm, emergency_contact_phone: e.target.value })} className="input-field" placeholder="+91 98765 00000" />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-200 bg-white flex-shrink-0">
                <button type="button" onClick={() => setShowEditModal(false)} disabled={busy === 'details'} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={busy === 'details'} className="btn-primary text-xs">
                  {busy === 'details' ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <section className="erp-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Profile Details</h2>
          {(isSelf || isAdmin || isHr) && (
            <button type="button" onClick={openEditDetails} className="text-xs font-semibold text-[#196B7A] hover:underline">
              Update Contact Info →
            </button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</p>
              <p className="mt-1 truncate text-sm font-semibold capitalize text-slate-900">{value || '—'}</p>
            </div>
          ))}
        </div>
        {employee.address && (
          <p className="mt-4 text-sm text-slate-600">
            <strong className="text-slate-900">Address:</strong> {employee.address}{employee.postalCode ? `, ${employee.postalCode}` : ''}
          </p>
        )}
      </section>

      {isAdmin && (
        <section className="erp-card p-6">
          <h2 className="text-lg font-bold text-slate-900">Login password</h2>
          <p className="mt-1 text-sm text-slate-500">Only admins can see this. The employee/intern panel never shows it.</p>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="flex-1 font-mono text-sm text-[#196B7A] font-semibold">
              {employee.loginPassword ? (showPassword ? employee.loginPassword : '••••••••') : 'Not stored yet. Set a new password below.'}
            </span>
            {employee.loginPassword && (
              <button type="button" onClick={() => setShowPassword((v) => !v)} className="text-xs font-semibold text-slate-700 hover:text-slate-900">
                {showPassword ? 'Hide' : 'Show'}
              </button>
            )}
          </div>
          <form onSubmit={saveAdminPassword} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} type="text" minLength={6} required className="input-field" placeholder="Set a new password" />
            <button disabled={busy === 'password'} className="btn-primary text-xs whitespace-nowrap">
              {busy === 'password' ? 'Saving…' : 'Update password'}
            </button>
          </form>
        </section>
      )}

      {isSelf && (
        <section className="erp-card p-6">
          <h2 className="text-lg font-bold text-slate-900">Change your password</h2>
          <p className="mt-1 text-sm text-slate-500">Use the password you log in with. Your new one stays private on this panel.</p>
          <form onSubmit={saveOwnPassword} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="password" required value={ownPassword.current} onChange={(e) => setOwnPassword({ ...ownPassword, current: e.target.value })} className="input-field sm:col-span-2" placeholder="Current password" />
            <input type="password" required minLength={6} value={ownPassword.next} onChange={(e) => setOwnPassword({ ...ownPassword, next: e.target.value })} className="input-field" placeholder="New password" />
            <input type="password" required minLength={6} value={ownPassword.confirm} onChange={(e) => setOwnPassword({ ...ownPassword, confirm: e.target.value })} className="input-field" placeholder="Confirm new password" />
            <button disabled={busy === 'password'} className="btn-primary text-xs sm:col-span-2 sm:w-fit">
              {busy === 'password' ? 'Saving…' : 'Change password'}
            </button>
          </form>
        </section>
      )}

      <section className="erp-card p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Documents & Letters</h2>
            <p className="mt-1 text-sm text-slate-500">{isSelf ? 'Download official PDFs, offer letters & files shared with you.' : 'PDFs uploaded here appear in this person\'s panel.'}</p>
          </div>
          <span className="text-xs font-semibold text-slate-500">{documents.length} file{documents.length === 1 ? '' : 's'}</span>
        </div>

        {(isAdmin || isHr) && (
          <form onSubmit={uploadDocument} className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto]">
            <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className="input-field" placeholder="Document title, e.g. Offer letter" />
            <input ref={docRef} type="file" accept="application/pdf,.pdf" required className="input-field file:mr-3 file:rounded-lg file:border-0 file:bg-[#0f172a] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white" />
            <button disabled={busy === 'doc'} className="btn-primary text-xs">
              {busy === 'doc' ? 'Uploading…' : 'Upload PDF'}
            </button>
          </form>
        )}

        <div className="mt-4 space-y-2">
          {documents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">No documents shared yet.</p>
          ) : documents.map((doc) => (
            <div key={doc.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#0f172a] text-[10px] font-bold text-white">PDF</div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{doc.title}</p>
                <p className="truncate text-xs text-slate-500">{doc.fileName} · {formatSize(doc.size)} · {formatDate(doc.createdAt)}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => downloadDocument(doc)} className="btn-secondary text-xs py-1.5 px-3">
                  Download
                </button>
                {(isAdmin || isHr) && (
                  <button type="button" onClick={() => removeDocument(doc)} className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
