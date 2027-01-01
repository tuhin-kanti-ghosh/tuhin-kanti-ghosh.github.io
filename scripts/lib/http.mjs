// Minimal retrying HTTP fetch with timeouts and conditional requests. No tokens in logs.
export class HttpError extends Error {
  constructor(message, status = 0, retryAfter = 0) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fetchWithRetry(url, { headers = {}, timeoutMs = 15000, tries = 3, method = 'GET', payload = undefined } = {}) {
  let last;
  for (let attempt = 0; attempt < tries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers, signal: controller.signal, method, body: payload });
      if (res.status === 304) return { status: 304, notModified: true, body: null, headers: res.headers };
      if (res.status === 403 || res.status === 429) {
        const reset = Number(res.headers.get('x-ratelimit-reset') || 0);
        const retryAfter = Number(res.headers.get('retry-after') || 0) || (reset ? Math.max(0, reset * 1000 - Date.now()) : 0);
        if (attempt < tries - 1 && retryAfter < 60000) {
          await sleep(Math.min(60000, retryAfter || 1500 * (attempt + 1)));
          continue;
        }
        throw new HttpError(`Rate limited (${res.status})`, res.status, retryAfter);
      }
      if (!res.ok) throw new HttpError(`HTTP ${res.status} for ${new URL(url).pathname}`, res.status);
      const text = await res.text();
      let body = null;
      try { body = JSON.parse(text); } catch { body = text; }
      return { status: res.status, body, headers: res.headers, notModified: false };
    } catch (err) {
      last = err;
      if (err instanceof HttpError && err.status < 500 && err.status !== 0) throw err;
      if (attempt < tries - 1) await sleep(800 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw last || new HttpError('Request failed');
}

export async function fetchJson(url, options = {}) {
  const result = await fetchWithRetry(url, options);
  if (result.notModified) return null;
  return result.body;
}
