import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const LAST_SEEN_KEY = 'tripChatLastSeen:v1';

const readLastSeenMap = () => {
  try {
    return JSON.parse(localStorage.getItem(LAST_SEEN_KEY) || '{}');
  } catch {
    return {};
  }
};

const writeLastSeenMap = (map) => {
  localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(map));
};

// Mention format: @[Full Name]
const mentionRegex = /@\[([^\]]{2,60})\]/g;

const highlightMentions = (text) => {
  const parts = [];
  let lastIndex = 0;
  let match;
  // eslint-disable-next-line no-cond-assign
  while ((match = mentionRegex.exec(text)) !== null) {
    const start = match.index;
    const end = match.index + match[0].length;
    if (start > lastIndex) parts.push({ type: 'text', value: text.slice(lastIndex, start) });
    parts.push({ type: 'mention', value: `@${match[1]}` });
    lastIndex = end;
  }
  if (lastIndex < text.length) parts.push({ type: 'text', value: text.slice(lastIndex) });
  return parts.length ? parts : [{ type: 'text', value: text }];
};

const ChatPage = () => {
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?._id;

  const [trips, setTrips] = useState([]);
  const [unreadByTrip, setUnreadByTrip] = useState({});
  const [activeTripId, setActiveTripId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingTrips, setLoadingTrips] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);

  const listRef = useRef(null);
  const lastSeenMapRef = useRef(readLastSeenMap());

  const activeTrip = useMemo(
    () => trips.find(t => t._id === activeTripId) || null,
    [trips, activeTripId]
  );

  const getTripDateTime = (trip) => {
    const tripDateObj = new Date(trip.date);
    const y = tripDateObj.getFullYear();
    const m = String(tripDateObj.getMonth() + 1).padStart(2, '0');
    const d = String(tripDateObj.getDate()).padStart(2, '0');
    return new Date(`${y}-${m}-${d}T${trip.time}:00`);
  };

  const isExpiredTrip = (trip) =>
    trip && ['scheduled', 'ongoing'].includes(trip.status) && new Date() > getTripDateTime(trip);

  const chatMembers = useMemo(() => {
    if (!activeTrip) return [];
    const people = [];
    if (activeTrip.creator) people.push(activeTrip.creator);
    (activeTrip.participants || [])
      .filter(p => p.status === 'joined')
      .forEach(p => {
        if (p.user) people.push(p.user);
      });
    const uniq = new Map();
    people.forEach(p => {
      if (!p?._id) return;
      if (!uniq.has(p._id)) uniq.set(p._id, p);
    });
    return Array.from(uniq.values());
  }, [activeTrip]);

  const mentionCandidates = useMemo(() => {
    if (!mentionOpen) return [];
    const q = mentionQuery.toLowerCase();
    return chatMembers
      .filter(p => p._id !== currentUserId)
      .filter(p => (p.name || '').toLowerCase().includes(q))
      .slice(0, 6);
  }, [mentionOpen, mentionQuery, chatMembers, currentUserId]);

  const recomputeUnread = async (tripList) => {
    const lastSeenMap = lastSeenMapRef.current;
    const unreadCounts = {};

    await Promise.all(
      tripList.map(async (t) => {
        const since = lastSeenMap[t._id];
        try {
          const params = since ? { since, limit: 200 } : { limit: 200 };
          const res = await axios.get(`http://localhost:5000/api/trips/${t._id}/messages`, { params });
          const msgs = res.data || [];
          const count = msgs.filter(m => m.sender?._id !== currentUserId).length;
          unreadCounts[t._id] = count;
        } catch {
          unreadCounts[t._id] = 0;
        }
      })
    );

    setUnreadByTrip(unreadCounts);
  };

  const fetchTrips = async () => {
    if (!isAuthenticated) return;
    setLoadingTrips(true);
    setError('');
    try {
      const res = await axios.get('http://localhost:5000/api/trips/my');
      const tripList = (res.data || []).filter(t => t.creator || (t.participants || []).length > 0);
      setTrips(tripList);
      if (!activeTripId && tripList.length > 0) setActiveTripId(tripList[0]._id);
      await recomputeUnread(tripList);
    } catch (err) {
      setError('Could not load your trips');
    } finally {
      setLoadingTrips(false);
    }
  };

  const fetchMessages = async (tripId) => {
    if (!tripId) return;
    setLoadingMessages(true);
    setError('');
    try {
      const res = await axios.get(`http://localhost:5000/api/trips/${tripId}/messages`, { params: { limit: 200 } });
      setMessages(res.data || []);
      requestAnimationFrame(() => {
        if (listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight;
        }
      });
    } catch (err) {
      setError('Could not load chat');
    } finally {
      setLoadingMessages(false);
    }
  };

  const markSeen = (tripId) => {
    const nowIso = new Date().toISOString();
    const next = { ...lastSeenMapRef.current, [tripId]: nowIso };
    lastSeenMapRef.current = next;
    writeLastSeenMap(next);
    setUnreadByTrip(prev => ({ ...prev, [tripId]: 0 }));
  };

  useEffect(() => {
    fetchTrips();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  useEffect(() => {
    if (activeTripId) {
      fetchMessages(activeTripId);
      markSeen(activeTripId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTripId]);

  useEffect(() => {
    if (!activeTripId) return undefined;
    const id = setInterval(async () => {
      await fetchMessages(activeTripId);
      await recomputeUnread(trips);
    }, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTripId, trips.length]);

  const handleTextChange = (e) => {
    const v = e.target.value;
    setText(v);
    const cursor = e.target.selectionStart || v.length;
    const upToCursor = v.slice(0, cursor);
    const at = upToCursor.lastIndexOf('@');
    if (at >= 0) {
      const afterAt = upToCursor.slice(at + 1);
      if (!afterAt.includes('\n') && afterAt.length <= 30) {
        setMentionOpen(true);
        setMentionQuery(afterAt);
        setMentionIndex(0);
        return;
      }
    }
    setMentionOpen(false);
  };

  const insertMention = (person) => {
    const input = document.getElementById('chat-input');
    const v = text;
    const cursor = input?.selectionStart ?? v.length;
    const upToCursor = v.slice(0, cursor);
    const at = upToCursor.lastIndexOf('@');
    if (at < 0) return;
    const before = v.slice(0, at);
    const after = v.slice(cursor);
    const next = `${before}@[${person.name}] ${after}`;
    setText(next);
    setMentionOpen(false);
    requestAnimationFrame(() => {
      input?.focus();
    });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeTripId) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    setError('');
    try {
      const res = await axios.post(`http://localhost:5000/api/trips/${activeTripId}/messages`, { text: trimmed });
      setMessages(prev => [...prev, res.data]);
      setText('');
      markSeen(activeTripId);
      requestAnimationFrame(() => {
        if (listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight;
        }
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (!mentionOpen || mentionCandidates.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMentionIndex(i => Math.min(i + 1, mentionCandidates.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMentionIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (mentionCandidates[mentionIndex]) {
        e.preventDefault();
        insertMention(mentionCandidates[mentionIndex]);
      }
    } else if (e.key === 'Escape') {
      setMentionOpen(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-6 max-w-md w-full">
          <h2 className="text-xl font-semibold text-pastelnavy mb-2">Chat</h2>
          <p className="text-sm text-gray-600">Please log in to use chat.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto p-6">
        <h1 className="text-2xl font-bold text-pastelnavy mb-4">Chat</h1>

        {error && (
          <div className="mb-3 text-sm text-red-600">{error}</div>
        )}

        <div className="bg-white rounded-lg shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-3">
          <div className="border-r">
            <div className="p-3 border-b flex items-center justify-between">
              <p className="text-sm font-semibold text-pastelnavy">Your trips</p>
              <button
                type="button"
                onClick={fetchTrips}
                className="text-xs px-2 py-1 border rounded-md hover:bg-gray-100"
              >
                Refresh
              </button>
            </div>
            {loadingTrips ? (
              <p className="p-3 text-sm text-gray-600">Loading…</p>
            ) : trips.length === 0 ? (
              <p className="p-3 text-sm text-gray-600">No trips yet.</p>
            ) : (
              <div className="max-h-[520px] overflow-y-auto">
                {trips.map(t => {
                  const isActive = t._id === activeTripId;
                  const unread = unreadByTrip[t._id] || 0;
                  const expired = isExpiredTrip(t);
                  return (
                    <button
                      type="button"
                      key={t._id}
                      onClick={() => setActiveTripId(t._id)}
                      className={`w-full text-left px-3 py-3 border-b hover:bg-gray-50 ${isActive ? 'bg-gray-50' : ''}`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-gray-800">
                          {t.source} → {t.destination}
                        </p>
                        <div className="flex items-center gap-2">
                          {expired && (
                            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-semibold">
                              Expired
                            </span>
                          )}
                          {unread > 0 && (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"
                              aria-label="Unread chat messages"
                            />
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {new Date(t.date).toLocaleDateString()} • {t.time}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="md:col-span-2">
            {!activeTrip ? (
              <div className="p-6">
                <p className="text-sm text-gray-600">Select a trip to start chatting.</p>
              </div>
            ) : (
              <>
                <div className="p-3 border-b">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-pastelnavy">
                      {activeTrip.source} → {activeTrip.destination}
                    </p>
                    {isExpiredTrip(activeTrip) && (
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
                        Expired
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    Tag someone with <span className="font-mono">@name</span>
                  </p>
                </div>

                <div ref={listRef} className="p-3 h-[420px] overflow-y-auto bg-gray-50">
                  {loadingMessages ? (
                    <p className="text-sm text-gray-600">Loading chat…</p>
                  ) : messages.length === 0 ? (
                    <p className="text-sm text-gray-600">No messages yet.</p>
                  ) : (
                    messages.map(m => {
                      const mine = m.sender?._id === currentUserId;
                      return (
                        <div key={m._id} className={`mb-2 flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm shadow-sm ${
                            mine ? 'bg-pastelblue text-white' : 'bg-white text-gray-800'
                          }`}>
                            <p className={`text-[11px] mb-0.5 ${mine ? 'text-white/80' : 'text-gray-500'}`}>
                              {mine ? 'You' : (m.sender?.name || 'Unknown')}
                            </p>
                            <p className="whitespace-pre-wrap">
                              {highlightMentions(m.text).map((p, idx) =>
                                p.type === 'mention' ? (
                                  <span
                                    key={idx}
                                    className={`font-semibold ${mine ? 'text-white underline' : 'text-pastelnavy underline'}`}
                                  >
                                    {p.value}
                                  </span>
                                ) : (
                                  <span key={idx}>{p.value}</span>
                                )
                              )}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-3 border-t relative">
                  {mentionOpen && mentionCandidates.length > 0 && (
                    <div className="absolute bottom-[60px] left-3 right-3 bg-white border rounded-md shadow-md overflow-hidden">
                      {mentionCandidates.map((p, idx) => (
                        <button
                          type="button"
                          key={p._id}
                          onClick={() => insertMention(p)}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${
                            idx === mentionIndex ? 'bg-gray-50' : ''
                          }`}
                        >
                          {p.name} <span className="text-xs text-gray-500">({p.email})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleSend} className="flex gap-2">
                    <input
                      id="chat-input"
                      type="text"
                      value={text}
                      onChange={handleTextChange}
                      onKeyDown={handleKeyDown}
                      placeholder="Type a message…"
                      disabled={sending}
                      className="flex-1 border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
                    />
                    <button
                      type="submit"
                      disabled={sending || !text.trim()}
                      className="px-4 py-2 text-sm bg-green-700 text-white rounded-md hover:bg-green-600 disabled:bg-gray-300 disabled:text-gray-600"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;

