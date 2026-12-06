import { useState } from 'react';

export default function Sidebar({ user, channels, users, online, activeId, label, onSelect, onCreate, onDm, onLogout }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const rooms = channels.filter((c) => c.type === 'channel');
  const dmFor = (u) => channels.find((c) => c.type === 'dm' && c.members.some((m) => m._id === u._id));

  async function create(e) {
    e.preventDefault();
    setError('');
    try { await onCreate(name); setName(''); } catch (err) { setError(err.message); }
  }

  return (
    <aside className="side">
      <div className="me">
        <div>
          <strong>{user.name}</strong>
          <span><i className="dot on" /> Online</span>
        </div>
        <button onClick={onLogout}>Log out</button>
      </div>

      <h4>Channels</h4>
      {rooms.map((c) => (
        <button key={c._id} className={'row' + (c._id === activeId ? ' active' : '')} onClick={() => onSelect(c._id)}>
          <span># {label(c)}</span>
          {c.unread > 0 && <b className="badge">{c.unread}</b>}
        </button>
      ))}
      <form className="new" onSubmit={create}>
        <input placeholder="New channel" value={name} onChange={(e) => setName(e.target.value)} />
        <button aria-label="Create channel">+</button>
      </form>
      {error && <p className="side-error">{error}</p>}

      <h4>Direct messages</h4>
      {users.length === 0 && <p className="hint">Invite a teammate to register. They appear here.</p>}
      {users.map((u) => {
        const dm = dmFor(u);
        return (
          <button key={u._id} className={'row' + (dm && dm._id === activeId ? ' active' : '')} onClick={() => onDm(u)}>
            <span><i className={'dot' + (online.has(u._id) ? ' on' : '')} /> {u.name}</span>
            {dm?.unread > 0 && <b className="badge">{dm.unread}</b>}
          </button>
        );
      })}
    </aside>
  );
}
