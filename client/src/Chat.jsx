import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, getToken } from './api.js';
import Sidebar from './Sidebar.jsx';
import Messages from './Messages.jsx';

export default function Chat({ user, onLogout }) {
  const [channels, setChannels] = useState([]);
  const [users, setUsers] = useState([]);
  const [online, setOnline] = useState(new Set());
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [typing, setTyping] = useState({});
  const [results, setResults] = useState(null);
  const [toast, setToast] = useState(null);
  const socketRef = useRef(null);
  const activeRef = useRef(null);
  const channelsRef = useRef([]);
  activeRef.current = activeId;
  channelsRef.current = channels;

  const label = (c) => {
    if (!c) return '';
    if (c.type === 'dm') return c.members.find((m) => m._id !== user.id)?.name || 'Direct message';
    return c.name;
  };
  const labelOf = (id) => {
    const c = channelsRef.current.find((x) => x._id === id);
    return c ? (c.type === 'dm' ? '@' : '#') + label(c) : '';
  };

  // Initial data
  useEffect(() => {
    api('/channels').then((list) => {
      setChannels(list);
      const first = list.find((c) => c.name === 'general') || list[0];
      if (first) setActiveId(first._id);
    });
    api('/users').then(setUsers);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }, []);

  // Live connection
  useEffect(() => {
    const s = io({ auth: { token: getToken() } });
    socketRef.current = s;

    s.on('presence:list', (ids) => setOnline(new Set(ids)));
    s.on('presence', ({ userId, online: on }) =>
      setOnline((prev) => { const n = new Set(prev); on ? n.add(userId) : n.delete(userId); return n; }));
    s.on('user:new', (u) => setUsers((prev) => (prev.some((x) => x._id === u._id) || u._id === user.id ? prev : [...prev, u])));
    s.on('channel:new', (ch) => setChannels((prev) => (prev.some((c) => c._id === ch._id) ? prev : [...prev, ch])));
    s.on('typing', ({ channelId, userId, name, isTyping }) =>
      setTyping((prev) => {
        const room = { ...(prev[channelId] || {}) };
        if (isTyping) room[userId] = name; else delete room[userId];
        return { ...prev, [channelId]: room };
      }));

    s.on('message:new', (msg) => {
      const mine = msg.sender._id === user.id;
      setTyping((prev) => {
        const room = { ...(prev[msg.channel] || {}) };
        delete room[msg.sender._id];
        return { ...prev, [msg.channel]: room };
      });
      if (msg.channel === activeRef.current) {
        setMessages((prev) => [...prev, msg]);
        if (!mine) api(`/channels/${msg.channel}/read`, { method: 'POST' });
      } else if (!mine) {
        setChannels((prev) => prev.map((c) => (c._id === msg.channel ? { ...c, unread: c.unread + 1 } : c)));
        const where = labelOf(msg.channel);
        const body = msg.text || (msg.file ? 'Sent a file: ' + msg.file.name : '');
        setToast({ title: `${msg.sender.name} in ${where}`, body, channel: msg.channel });
        setTimeout(() => setToast(null), 4000);
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted')
          new Notification(`${msg.sender.name} in ${where}`, { body });
      }
    });
    return () => s.disconnect();
  }, []);

  // Open a conversation
  useEffect(() => {
    if (!activeId) return;
    setResults(null);
    setMessages([]);
    api(`/channels/${activeId}/messages`).then(setMessages);
    api(`/channels/${activeId}/read`, { method: 'POST' });
    setChannels((prev) => prev.map((c) => (c._id === activeId ? { ...c, unread: 0 } : c)));
  }, [activeId]);

  // Unread total in the browser tab title
  useEffect(() => {
    const total = channels.reduce((n, c) => n + c.unread, 0);
    document.title = total ? `(${total}) Chat` : 'Chat';
  }, [channels]);

  const send = (text, file, ack) => socketRef.current.emit('message:send', { channelId: activeId, text, file }, ack);
  const sendTyping = (isTyping) => socketRef.current.emit('typing', { channelId: activeId, isTyping });

  async function openDm(person) {
    const ch = await api('/channels/dm', { method: 'POST', body: { userId: person._id } });
    setChannels((prev) => (prev.some((c) => c._id === ch._id) ? prev : [...prev, ch]));
    setActiveId(ch._id);
  }
  async function createChannel(name) {
    const ch = await api('/channels', { method: 'POST', body: { name } });
    setChannels((prev) => (prev.some((c) => c._id === ch._id) ? prev : [...prev, ch]));
    setActiveId(ch._id);
  }
  async function search(q) {
    setResults(q.trim().length < 2 ? null : await api('/search?q=' + encodeURIComponent(q.trim())));
  }

  const active = channels.find((c) => c._id === activeId);
  const typingNames = Object.values(typing[activeId] || {});

  return (
    <div className="shell">
      <Sidebar
        user={user} channels={channels} users={users} online={online} activeId={activeId} label={label}
        onSelect={setActiveId} onCreate={createChannel} onDm={openDm} onLogout={onLogout}
      />
      <Messages
        key={activeId}
        title={active ? (active.type === 'dm' ? '@' : '#') + label(active) : ''}
        messages={messages} typingNames={typingNames} results={results} labelOf={labelOf}
        onSend={send} onTyping={sendTyping} onSearch={search}
        onOpenResult={(m) => setActiveId(m.channel)}
      />
      {toast && (
        <button className="toast" onClick={() => { setActiveId(toast.channel); setToast(null); }}>
          <strong>{toast.title}</strong>
          <span>{toast.body}</span>
        </button>
      )}
    </div>
  );
}
