import { useEffect, useState } from 'react';
import { api, getToken } from './api.js';
import Auth from './Auth.jsx';
import Chat from './Chat.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) return setReady(true);
    api('/auth/me')
      .then(setUser)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return null;
  if (!user)
    return <Auth onAuth={({ token, user }) => { localStorage.setItem('token', token); setUser(user); }} />;
  return <Chat user={user} onLogout={() => { localStorage.removeItem('token'); setUser(null); }} />;
}
