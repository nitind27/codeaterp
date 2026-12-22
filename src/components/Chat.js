'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';

const ini = (n) => (n ? n.split(' ').filter(Boolean).map((c) => c[0]).join('').slice(0, 2).toUpperCase() : '?');
const AV = [
  'from-[#0f172a] to-[#196B7A]',
  'from-[#1e3a5f] to-[#0891b2]',
  'from-[#0f4c54] to-[#2dd4bf]',
  'from-[#1e293b] to-[#3b82f6]',
];
const av = (id) => AV[(Number(id) || 0) % AV.length];
const TI = { general: '🌐', department: '🏢', project: '📁', direct: '👤' };
const QUICK_EMOJIS = ['👍', '✅', '👏', '🔥', '👀', '🙏'];

function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fmtDayLabel(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const yest = new Date();
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function Chat({ channel, user, socket, socketReady, isPeerOnline = false, onBack }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [msgSearch, setMsgSearch] = useState('');
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(new Map());

  const bottomRef = useRef(null);
  const typingTimer = useRef(null);
  const msgsRef = useRef([]);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 35);
  }, []);

  const fetchHistory = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/messages?channelId=${channel.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        msgsRef.current = d.messages || [];
        setMessages(d.messages || []);
      }
    } catch (e) {
      console.error('Load messages error', e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [channel.id]);

  useEffect(() => {
    msgsRef.current = [];
    setMessages([]);
    setTyping(new Map());
    setMsgSearch('');
    fetchHistory(false);
  }, [channel.id, fetchHistory]);

  // Background poll fallback every 8s when socket is disconnected
  useEffect(() => {
    if (socketReady) return;
    const iv = setInterval(() => fetchHistory(true), 8000);
    return () => clearInterval(iv);
  }, [socketReady, fetchHistory]);

  // Join / leave socket room
  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit('join_channel', channel.id);
    if (socket.connected) join();
    socket.on('connect', join);
    return () => {
      socket.off('connect', join);
      socket.emit('leave_channel', channel.id);
    };
  }, [channel.id, socket]);

  // Real-time socket listeners
  useEffect(() => {
    if (!socket) return;

    const onMessage = (msg) => {
      if (String(msg.channelId) !== String(channel.id)) return;
      const next = msgsRef.current.filter((m) => (!msg.tmpId || m.id !== msg.tmpId) && String(m.id) !== String(msg.id));
      next.push(msg);
      msgsRef.current = next;
      setMessages(next);
      setTyping((prev) => {
        const n = new Map(prev);
        n.delete(String(msg.userId));
        return n;
      });
    };

    const onDeleted = ({ channelId, messageId }) => {
      if (String(channelId) !== String(channel.id)) return;
      msgsRef.current = msgsRef.current.filter((m) => String(m.id) !== String(messageId));
      setMessages([...msgsRef.current]);
    };

    const onTyping = (d) => {
      if (String(d.channelId) !== String(channel.id) || String(d.userId) === String(user.id)) return;
      setTyping((prev) => {
        const n = new Map(prev);
        n.set(String(d.userId), d.userName);
        return n;
      });
    };

    const onStopTyping = (d) => {
      if (String(d.channelId) !== String(channel.id)) return;
      setTyping((prev) => {
        const n = new Map(prev);
        n.delete(String(d.userId));
        return n;
      });
    };

    socket.on('new_message', onMessage);
    socket.on('message_deleted', onDeleted);
    socket.on('user_typing', onTyping);
    socket.on('user_stop_typing', onStopTyping);

    return () => {
      socket.off('new_message', onMessage);
      socket.off('message_deleted', onDeleted);
      socket.off('user_typing', onTyping);
      socket.off('user_stop_typing', onStopTyping);
    };
  }, [channel.id, socket, user.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, scrollToBottom]);

  const sendMessage = async (e) => {
    if (e) e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    setInput('');
    clearTimeout(typingTimer.current);

    if (socket?.connected) {
      const tmpId = `tmp_${Date.now()}`;
      const myName = user.employee?.fullName || (user.employee ? `${user.employee.firstName || ''} ${user.employee.lastName || ''}`.trim() : '') || user.email || 'You';
      const optimistic = {
        id: tmpId,
        channelId: channel.id,
        userId: user.id,
        userName: myName,
        message: text,
        attachment: null,
        isEdited: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      msgsRef.current = [...msgsRef.current, optimistic];
      setMessages([...msgsRef.current]);
      socket.emit('send_message', { channelId: channel.id, message: text, tmpId });
      socket.emit('stop_typing', { channelId: channel.id });
    } else {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch('/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ channelId: channel.id, message: text }),
        });
        const d = await res.json();
        if (d.success && d.message) {
          msgsRef.current = [...msgsRef.current, d.message];
          setMessages([...msgsRef.current]);
        } else {
          toast.error(d.error || 'Could not send message');
          setInput(text);
        }
      } catch {
        toast.error('Failed to send message');
        setInput(text);
      }
    }
    setSending(false);
  };

  const handleDeleteMsg = async (msg) => {
    if (String(msg.id).startsWith('tmp_')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/messages?id=${msg.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        msgsRef.current = msgsRef.current.filter((m) => String(m.id) !== String(msg.id));
        setMessages([...msgsRef.current]);
        socket?.emit('delete_message', { channelId: channel.id, messageId: msg.id });
        toast.success('Message deleted');
      } else {
        toast.error(d.error || 'Could not delete');
      }
    } catch {
      toast.error('Error deleting message');
    }
  };

  const handleTyping = (e) => {
    setInput(e.target.value);
    if (!socket?.connected) return;
    socket.emit('typing', { channelId: channel.id });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit('stop_typing', { channelId: channel.id });
    }, 1500);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const visibleMessages = msgSearch.trim()
    ? messages.filter((m) => `${m.message} ${m.userName}`.toLowerCase().includes(msgSearch.trim().toLowerCase()))
    : messages;

  const isMe = (id) => String(id) === String(user.id);
  const canDelete = (msg) => isMe(msg.userId) || ['admin', 'hr'].includes(user.role);

  return (
    <div className="flex flex-col h-full bg-white text-slate-900">
      {/* Crisp Chat Header */}
      <div className="flex-shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="md:hidden flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <div className="w-9 h-9 rounded-xl bg-[#0f172a] text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
            {channel.type === 'direct' ? ini(channel.name) : (TI[channel.type] || '#')}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 truncate">
                {channel.type === 'direct' ? channel.name : `#${channel.name}`}
              </h2>
              {channel.type === 'direct' && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isPeerOnline ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}>
                  {isPeerOnline ? 'Online' : 'Offline'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {channel.description || (channel.type === 'direct' ? 'Direct private conversation' : `${channel.member_count || 1} members`)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {showMsgSearch && (
            <input
              value={msgSearch}
              onChange={(e) => setMsgSearch(e.target.value)}
              placeholder="Find in chat…"
              className="w-36 sm:w-48 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:border-[#196B7A]"
            />
          )}
          <button
            type="button"
            onClick={() => { setShowMsgSearch((p) => !p); setMsgSearch(''); }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            title="Search messages"
          >
            Search
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 bg-[#f8fafc] space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="spinner" />
          </div>
        ) : visibleMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-200/70 text-slate-700 flex items-center justify-center text-2xl mb-3">
              {TI[channel.type] || '#'}
            </div>
            <p className="text-slate-800 font-bold text-sm">
              {msgSearch ? 'No matching messages' : 'No messages yet'}
            </p>
            <p className="text-slate-500 text-xs mt-1">
              {msgSearch ? 'Try a different keyword' : 'Start the conversation below'}
            </p>
          </div>
        ) : (
          visibleMessages.map((msg, idx) => {
            const mine = isMe(msg.userId);
            const prev = visibleMessages[idx - 1];
            const dayLabel = fmtDayLabel(msg.createdAt);
            const prevDay = prev ? fmtDayLabel(prev.createdAt) : '';
            const showDay = !prev || dayLabel !== prevDay;
            const showHeader = !prev || showDay || String(prev.userId) !== String(msg.userId) || (new Date(msg.createdAt) - new Date(prev.createdAt)) > 5 * 60 * 1000;
            const isPending = String(msg.id).startsWith('tmp_');

            return (
              <React.Fragment key={msg.id}>
                {showDay && (
                  <div className="flex items-center gap-3 my-3">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                      {dayLabel}
                    </span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                )}

                <div className={`flex gap-2.5 group ${mine ? 'justify-end' : 'justify-start'} ${showHeader ? 'mt-2' : 'mt-0.5'}`}>
                  {!mine && (
                    showHeader ? (
                      <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${av(msg.userId)} flex items-center justify-center text-white font-bold text-[11px] flex-shrink-0 mt-0.5 shadow-xs`}>
                        {ini(msg.userName)}
                      </div>
                    ) : <div className="w-8 flex-shrink-0" />
                  )}

                  <div className={`max-w-[78%] sm:max-w-[68%] flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    {showHeader && (
                      <div className="flex items-center gap-2 mb-1 px-1">
                        <span className="text-[11px] font-bold text-slate-700">
                          {mine ? 'You' : msg.userName}
                        </span>
                        <span className="text-[10px] text-slate-400">{fmtTime(msg.createdAt)}</span>
                      </div>
                    )}

                    <div className={`relative rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap shadow-xs ${
                      mine
                        ? 'bg-gradient-to-br from-[#0f172a] to-[#196B7A] text-white rounded-tr-sm'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-tl-sm'
                    } ${isPending ? 'opacity-70' : ''}`}>
                      {msg.message}
                      {isPending && <span className="block text-[9px] text-cyan-200 mt-0.5 italic">sending…</span>}

                      {!isPending && (
                        <div className={`hidden group-hover:flex items-center gap-1 absolute -top-3 ${mine ? 'left-0 -translate-x-2' : 'right-0 translate-x-2'} bg-white border border-slate-200 rounded-lg shadow px-1.5 py-0.5`}>
                          <button
                            type="button"
                            onClick={() => { navigator.clipboard?.writeText(msg.message); toast.success('Copied'); }}
                            className="text-[10px] font-semibold text-slate-600 hover:text-slate-900 px-1"
                          >
                            Copy
                          </button>
                          {canDelete(msg) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMsg(msg)}
                              className="text-[10px] font-semibold text-rose-600 hover:text-rose-800 px-1"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}

        {/* Typing indicator */}
        {typing.size > 0 && (
          <div className="flex items-center gap-2 pt-2 px-1">
            <div className="flex gap-1 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-xs items-center">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#196B7A] animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
              <span className="text-[11px] font-semibold text-slate-600 ml-1">
                {[...typing.values()].join(', ')} {typing.size === 1 ? 'is' : 'are'} typing…
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="flex-shrink-0 px-4 py-3 border-t border-slate-200 bg-white space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setInput((p) => `${p}${p && !p.endsWith(' ') ? ' ' : ''}${em} `)}
                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs transition"
              >
                {em}
              </button>
            ))}
          </div>
          {!socketReady && (
            <span className="text-[10px] font-semibold text-amber-700">Reconnecting (REST fallback active)</span>
          )}
        </div>

        <form onSubmit={sendMessage} className="flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={handleTyping}
            onKeyDown={handleKeyDown}
            placeholder={`Write a message to ${channel.type === 'direct' ? channel.name : '#' + channel.name}…`}
            className="input-field flex-1"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="btn-primary h-[42px] px-4 text-xs flex-shrink-0"
          >
            {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
