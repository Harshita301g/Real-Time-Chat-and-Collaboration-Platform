import { useEffect, useRef, useState } from 'react';
import { upload } from './api.js';

const time = (d) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const day = (d) => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short' });
const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

function Msg({ m, where, onClick }) {
  const f = m.file;
  return (
    <div className={'msg' + (onClick ? ' hit' : '')} onClick={onClick}>
      <div className="avatar">{m.sender.name[0]}</div>
      <div className="body">
        <div className="meta">
          <b>{m.sender.name}</b>
          <span>{day(m.createdAt)} {time(m.createdAt)}</span>
          {where && <em>{where}</em>}
        </div>
        {m.text && <p>{m.text}</p>}
        {f && (/^image\//.test(f.mime)
          ? <a href={f.url} target="_blank" rel="noreferrer"><img className="shot" src={f.url} alt={f.name} /></a>
          : <a className="file" href={f.url} download={f.name}>{f.name} <span>{size(f.size)}</span></a>)}
      </div>
    </div>
  );
}

export default function Messages({ title, messages, typingNames, results, labelOf, onSend, onTyping, onSearch, onOpenResult }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const endRef = useRef();
  const timer = useRef();

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, results]);

  function change(e) {
    setText(e.target.value);
    onTyping(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onTyping(false), 2000);
  }
  async function pick(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setErr('');
    try { setFile(await upload(f)); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  function submit(e) {
    e.preventDefault();
    if (!text.trim() && !file) return;
    clearTimeout(timer.current);
    onTyping(false);
    onSend(text, file, (res) => res?.error && setErr(res.error));
    setText(''); setFile(null); setErr('');
  }

  const typingLine = typingNames.length
    ? `${typingNames.join(', ')} ${typingNames.length > 1 ? 'are' : 'is'} typing...`
    : '';

  return (
    <section className="main">
      <header className="bar">
        <h2>{title}</h2>
        <form onSubmit={(e) => { e.preventDefault(); onSearch(q); }}>
          <input type="search" placeholder="Search messages" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) onSearch(''); }} />
        </form>
      </header>

      <div className="feed">
        {results ? (
          <>
            <p className="hint">{results.length} result{results.length === 1 ? '' : 's'} for "{q}"</p>
            {results.map((m) => <Msg key={m._id} m={m} where={labelOf(m.channel)} onClick={() => { setQ(''); onOpenResult(m); }} />)}
          </>
        ) : (
          <>
            {messages.length === 0 && <p className="hint">No messages yet. Say hello.</p>}
            {messages.map((m) => <Msg key={m._id} m={m} />)}
          </>
        )}
        <div ref={endRef} />
      </div>

      <div className="typing">{typingLine}</div>
      <form className="composer" onSubmit={submit}>
        {file && <div className="chip">{file.name} <button type="button" onClick={() => setFile(null)}>Remove</button></div>}
        {err && <div className="error">{err}</div>}
        <div className="line">
          <label className="attach">{busy ? 'Uploading' : 'Attach'}<input type="file" hidden onChange={pick} /></label>
          <input placeholder={`Message ${title}`} value={text} onChange={change} />
          <button className="primary" disabled={busy}>Send</button>
        </div>
      </form>
    </section>
  );
}
