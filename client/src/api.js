export const getToken = () => localStorage.getItem('token');
const headers = () => (getToken() ? { Authorization: 'Bearer ' + getToken() } : {});

async function parse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers() },
    body: body ? JSON.stringify(body) : undefined,
  });
  return parse(res);
}

export async function upload(file) {
  const form = new FormData();
  form.append('file', file);
  return parse(await fetch('/api/upload', { method: 'POST', headers: headers(), body: form }));
}
