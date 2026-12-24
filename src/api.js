const KEY = 'lg_password';
export const getPassword = () => sessionStorage.getItem(KEY) || '';
export const setPassword = (v) => sessionStorage.setItem(KEY, v);

// Throws code NO_API when the server has no /api (plain `vite dev`), UNAUTH on 401.
export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getPassword()}` },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!(r.headers.get('content-type') || '').includes('application/json'))
    throw Object.assign(new Error('API not available'), { code: 'NO_API' });
  const data = await r.json();
  if (r.status === 401) throw Object.assign(new Error('Wrong password'), { code: 'UNAUTH' });
  if (!r.ok) throw Object.assign(new Error(data.error || 'Request failed'), { details: data.details, code: data.code });
  return data;
}
