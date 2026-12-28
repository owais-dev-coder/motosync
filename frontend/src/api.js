import { useCallback, useEffect, useState } from 'react';

const ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const KEY = 'motosync_token';

export const token = {
  get: () => localStorage.getItem(KEY),
  set: (value) => (value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY)),
};

export const asset = (url) => (!url ? null : url.startsWith('http') ? url : ORIGIN + url);

/** JSON request to the REST API. Throws an Error with the server's message. */
export async function api(path, { method = 'GET', body } = {}) {
  const sent = token.get();
  let res;
  try {
    res = await fetch(`${ORIGIN}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(sent ? { Authorization: `Bearer ${sent}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the MotoSync server. Is the backend running?');
  }
  const data = await res.json().catch(() => ({}));
  const fresh = res.headers.get('X-Refresh-Token');
  if (fresh && token.get() === sent) token.set(fresh);
  if (!res.ok) {
    if (res.status === 401 && sent && token.get() === sent) {
      token.set(null);
      window.dispatchEvent(new Event('motosync:signed-out'));
    }
    throw Object.assign(new Error(data.message || 'Request failed.'), { status: res.status });
  }
  return data;
}

export const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return s ? `?${s}` : '';
};

/** GET hook. Keeps the previous data while reloading; pass null to skip. */
export function useFetch(path) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(path), path });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) { setState({ data: null, error: null, loading: false, path }); return undefined; }
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path)
      .then((data) => live && setState({ data, error: null, loading: false, path }))
      .catch((error) => live && setState({ data: null, error, loading: false, path }));
    return () => { live = false; };
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, stale: state.path !== path, reload };
}
