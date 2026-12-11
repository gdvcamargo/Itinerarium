// Chamadas externas opcionais. Toda função aqui pode falhar (offline, CSP do Artifacts,
// limite de uso) e quem chama sempre tem um fallback local.

export class NetError extends Error {}

export async function fetchJson<T>(url: string, { timeout = 6000, signal }: { timeout?: number; signal?: AbortSignal } = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new NetError(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof NetError) throw err;
    throw new NetError(signal?.aborted ? 'cancelado' : 'sem acesso à rede');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Cache simples em sessionStorage (tolerante a storage bloqueado). */
export function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const k = `itn:cache:${key}`;
  try {
    const hit = sessionStorage.getItem(k);
    if (hit) return Promise.resolve(JSON.parse(hit) as T);
  } catch {
    /* storage indisponível */
  }
  return fn().then((v) => {
    try {
      sessionStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* ignore */
    }
    return v;
  });
}
