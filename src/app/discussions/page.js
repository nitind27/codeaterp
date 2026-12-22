'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import Chat from '../../components/Chat';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

const ini = (n) => (n ? n.split(' ').filter(Boolean).map((c) => c[0]).join('').slice(0, 2).toUpperCase() : '?');
const AV = [
  'from-[#0f172a] to-[#196B7A]',
  'from-[#1e3a5f] to-[#0891b2]',
  'from-[#0f4c54] to-[#2dd4bf]',
  'from-[#1e293b] to-[#3b82f6]',
  'from-[#134e4a] to-[#14b8a6]',
];
const av = (id) => AV[(Number(id) || 0) % AV.length];
const TI = { general: '🌐', department: '🏢', project: '📁', direct: '👤' };

export default function DiscussionsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [channels, setChannels] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('channels');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newCh, setNewCh] = useState({ name: '', type: 'general', description: '' });
  const [creating, setCreating] = useState(false);
  const [online, setOnline] = useState(new Set());
  const [socketReady, setSocketReady] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const ud = localStorage.getItem('user');
    if (!token || !ud) { router.push('/login'); return; }
    setUser(JSON.parse(ud));
    loadAll(token);
    initSocket(token);
    return () => {
      try { socketRef.current?.disconnect(); } catch {}
    };
  }, []);

  const initSocket = async (token) => {
    try {
      const { io } = await import('socket.io-client');
      const s = io(window.location.origin, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: Infinity,
        path: '/socket.io',
      });
      socketRef.current = s;
      s.on('connect', () => setSocketReady(true));
      s.on('disconnect', () => setSocketReady(false));
      s.on('reconnect', () => setSocketReady(true));
      s.on('online_users', (ids) => setOnline(new Set((ids || []).map((id) => Number(id)))));
      s.on('user_online', (d) => setOnline((p) => new Set([...p, Number(d.userId)])));
      s.on('user_offline', (d) => setOnline((p) => { const n = new Set(p); n.delete(Number(d.userId)); return n; }));
    } catch (e) {
      console.error('Socket init failed', e);
    }
  };

  const loadAll = useCallback(async (token) => {
    try {
      const [r1, r2] = await Promise.all([
        fetch('/api/channels', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/users/contacts', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const [d1, d2] = await Promise.all([r1.json(), r2.json()]);
      if (d1.success) {
        const list = d1.channels || [];
        setChannels(list);
        setSelected((prev) => {
          if (prev) {
            const refreshed = list.find((c) => c.id === prev.id);
            return refreshed || prev;
          }
          return list.find((c) => c.type === 'general' && !!c.is_member)
            || list.find((c) => !!c.is_member)
            || list.find((c) => c.type === 'general')
            || null;
        });
      }
      if (d2.success) setContacts(d2.contacts || []);
    } catch {
      toast.error('Failed to load discussions');
    } finally {
      setLoading(false);
    }
  }, []);

  const joinChannel = async (ch) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/channels/${ch.id}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const d = await res.json();
    if (d.success) {
      toast.success(`Joined #${ch.name}`);
      await loadAll(token);
      setSelected({ ...ch, is_member: true });
      setMobileShowChat(true);
    } else {
      toast.error(d.error || 'Could not join');
    }
  };

  const createChannel = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newCh),
      });
      const d = await res.json();
      if (d.success) {
        toast.success('Channel created!');
        setShowCreate(false);
        setNewCh({ name: '', type: 'general', description: '' });
        await loadAll(token);
        setSelected(d.channel);
        setTab('channels');
        setMobileShowChat(true);
      } else {
        toast.error(d.error || 'Failed to create channel');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setCreating(false);
    }
  };

  const openDM = async (contact) => {
    const token = localStorage.getItem('token');
    const ex = channels.find((c) => c.type === 'direct' && Number(c.dm_peer_id) === Number(contact.id));
    if (ex) {
      setSelected(ex);
      setTab('dms');
      setMobileShowChat(true);
      return;
    }
    try {
      const res = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: contact.name,
          type: 'direct',
          description: `Direct chat with ${contact.name}`,
          dm_user_id: contact.id,
        }),
      });
      const d = await res.json();
      if (d.success) {
        await loadAll(token);
        setSelected(d.channel);
        setTab('dms');
        setMobileShowChat(true);
      } else {
        toast.error(d.error || 'Failed to open direct chat');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const selectChannel = (ch) => {
    setSelected(ch);
    setMobileShowChat(true);
  };

  if (loading || !user) return <LogoLoader />;

  const groupChs = channels.filter((c) => c.type !== 'direct');
  const dmChs = channels.filter((c) => c.type === 'direct');
  const q = search.trim().toLowerCase();
  const filtChs = groupChs.filter((c) => !q || c.name.toLowerCase().includes(q));
  const filtDMs = dmChs.filter((c) => !q || (c.name || '').toLowerCase().includes(q));
  const filtContacts = contacts.filter((c) => Number(c.id) !== Number(user.id) && (!q || (c.name || '').toLowerCase().includes(q) || (c.role || '').toLowerCase().includes(q)));

  return (
    <Layout user={user}>
      <div
        className="flex rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-lg"
        style={{ height: 'calc(100vh - 188px)', minHeight: 480 }}
      >
        {/* ── LEFT DARK CHAT SIDEBAR ── */}
        <aside className={`
          erp-chat-sidebar flex-shrink-0 flex flex-col bg-[#0f172a] text-slate-100 border-r border-slate-800
          w-full md:w-72 lg:w-80
          ${mobileShowChat ? 'hidden md:flex' : 'flex'}
        `}>
          {/* Sidebar Header */}
          <div className="flex-shrink-0 p-4 border-b border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-white tracking-tight">Team Chat</h1>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  socketReady ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${socketReady ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                  {socketReady ? 'Live' : 'Syncing'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="px-2.5 py-1.5 rounded-xl bg-[#196B7A] hover:bg-[#0891b2] text-white text-[11px] font-bold transition shadow-xs"
                title="Create new channel"
              >
                + Channel
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search channels or team…"
                style={{ backgroundColor: '#1e293b', color: '#f8fafc', borderColor: '#334155', paddingLeft: '2.1rem' }}
                className="w-full pr-3 py-2 rounded-xl border text-xs placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setTab('channels')}
                className={`py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'channels' ? 'bg-[#196B7A] text-white shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                # Channels ({groupChs.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('dms')}
                className={`py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'dms' ? 'bg-[#196B7A] text-white shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                Direct ({filtContacts.length})
              </button>
            </div>
          </div>

          {/* Channels / Direct List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {tab === 'channels' ? (
              filtChs.length === 0 ? (
                <div className="text-center py-10 px-3">
                  <p className="text-xs text-slate-400">No channels found</p>
                  <button type="button" onClick={() => setShowCreate(true)} className="mt-3 px-3 py-1.5 rounded-lg bg-white/10 text-cyan-300 text-xs font-semibold hover:bg-white/20">
                    + Create First Channel
                  </button>
                </div>
              ) : (
                filtChs.map((ch) => {
                  const act = selected?.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => (ch.is_member ? selectChannel(ch) : joinChannel(ch))}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                        act
                          ? 'bg-gradient-to-r from-[#196B7A] to-[#0891b2] text-white border border-cyan-300/35 shadow-md'
                          : 'bg-slate-800/55 hover:bg-slate-800 text-slate-100 border border-slate-700/60'
                      }`}
                    >
                      <span className="text-base flex-shrink-0">{TI[ch.type] || '#'}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white truncate">#{ch.name}</p>
                          <span className={`text-[10px] font-semibold ${act ? 'text-cyan-100' : 'text-slate-300'}`}>
                            {ch.member_count || 0}
                          </span>
                        </div>
                        <p className={`text-[11px] truncate ${act ? 'text-cyan-100' : 'text-slate-300'}`}>
                          {ch.last_message || ch.description || `${ch.type} channel`}
                        </p>
                      </div>
                      {!ch.is_member && (
                        <span className="text-[10px] font-bold bg-cyan-400 text-slate-950 px-2 py-0.5 rounded-full flex-shrink-0">
                          Join
                        </span>
                      )}
                    </button>
                  );
                })
              )
            ) : (
              <>
                {filtDMs.length > 0 && (
                  <div className="mb-3">
                    <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                      Recent Chats
                    </p>
                    <div className="space-y-1">
                      {filtDMs.map((ch) => {
                        const act = selected?.id === ch.id;
                        const peerId = Number(ch.dm_peer_id);
                        const isOnline = online.has(peerId);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => selectChannel(ch)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition cursor-pointer ${
                              act
                                ? 'bg-gradient-to-r from-[#196B7A] to-[#0891b2] text-white border border-cyan-300/35 shadow-md'
                                : 'bg-slate-800/55 hover:bg-slate-800 text-slate-100 border border-slate-700/60'
                            }`}
                          >
                            <div className="relative flex-shrink-0">
                              <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${av(peerId || ch.id)} flex items-center justify-center text-white font-bold text-xs border border-white/15`}>
                                {ini(ch.name)}
                              </div>
                              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0f172a] ${isOnline ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-white truncate">{ch.name}</p>
                              <p className={`text-[11px] truncate ${act ? 'text-cyan-100' : 'text-slate-300'}`}>
                                {ch.last_message || (isOnline ? 'Online now' : 'Tap to message')}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  All Team Members
                </p>
                {filtContacts.length === 0 ? (
                  <p className="text-slate-400 text-xs text-center py-8">No team members found</p>
                ) : (
                  <div className="space-y-1">
                    {filtContacts.map((c) => {
                      const isOnline = online.has(Number(c.id));
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => openDM(c)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-slate-100 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/40 transition cursor-pointer"
                        >
                          <div className="relative flex-shrink-0">
                            <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${av(c.id)} flex items-center justify-center text-white font-bold text-xs border border-white/15`}>
                              {ini(c.name)}
                            </div>
                            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0f172a] ${isOnline ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{c.name}</p>
                            <p className="text-[10px] text-slate-300 truncate capitalize">
                              {c.designation || c.role?.replace('_', ' ')} {isOnline ? '· Online' : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* ── RIGHT CRISP WHITE CHAT AREA ── */}
        <section className={`
          flex-1 min-w-0 bg-white text-slate-900
          ${mobileShowChat ? 'flex flex-col' : 'hidden md:flex md:flex-col'}
        `}>
          {selected ? (
            <Chat
              key={selected.id}
              channel={selected}
              user={user}
              socket={socketRef.current}
              socketReady={socketReady}
              isPeerOnline={selected.type === 'direct' ? online.has(Number(selected.dm_peer_id)) : false}
              onBack={() => setMobileShowChat(false)}
            />
          ) : (
            <div className="flex items-center justify-center h-full bg-slate-50">
              <div className="text-center px-6 max-w-sm">
                <div className="w-16 h-16 rounded-2xl bg-[#0f172a] text-white flex items-center justify-center mx-auto mb-4 text-3xl shadow-md">
                  💬
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">Codeat Team Communication</h2>
                <p className="text-slate-500 text-xs mt-1">
                  Select a channel or message any colleague directly with real-time updates.
                </p>
                <div className="mt-5 flex justify-center gap-2">
                  <button type="button" onClick={() => setTab('dms')} className="btn-secondary text-xs">
                    Message Someone
                  </button>
                  <button type="button" onClick={() => setShowCreate(true)} className="btn-primary text-xs">
                    + Create Channel
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ── CREATE CHANNEL MODAL (SOLID WHITE) ── */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Create Group Channel</h3>
                <p className="text-xs text-slate-500 mt-0.5">Collaborate by project, department, or topic</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={createChannel} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Channel Name *</label>
                <input
                  type="text"
                  value={newCh.name}
                  onChange={(e) => setNewCh({ ...newCh, name: e.target.value })}
                  className="input-field"
                  placeholder="e.g. engineering-updates"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {['general', 'department', 'project'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewCh({ ...newCh, type: t })}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        newCh.type === t
                          ? 'bg-[#0f172a] text-white border-[#0f172a]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {TI[t]} {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  value={newCh.description}
                  onChange={(e) => setNewCh({ ...newCh, description: e.target.value })}
                  className="input-field resize-none"
                  rows={2}
                  placeholder="What is this channel about?"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowCreate(false)} disabled={creating} className="btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary text-xs">
                  {creating ? 'Creating…' : 'Create Channel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
