// Guarded fetch of one public homepage: http(s) only, standard ports, no IP
// or internal hosts, every redirect re-checked, size and time capped.
const MAX_BYTES = 800_000;

const badHost = (h) =>
  !h.includes(".") ||
  /^[\d.]+$/.test(h) ||
  h.includes(":") ||
  /(^|\.)(localhost|local|internal|lan|home|test|invalid|example|onion)$/.test(h);

export function checkUrl(raw) {
  let u;
  const s = String(raw || "").trim();
  try { u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); } catch { return null; }
  if (!["http:", "https:"].includes(u.protocol)) return null;
  if (u.port && !["80", "443"].includes(u.port)) return null;
  if (u.username || u.password) return null;
  if (badHost(u.hostname.toLowerCase())) return null;
  return u;
}

export async function fetchPage(u, { timeoutMs = 15000, userAgent } = {}) {
  let url = u;
  for (let hop = 0; hop < 6; hop++) {
    const t0 = Date.now();
    const res = await fetch(url.toString(), {
      redirect: "manual",
      headers: {
        "User-Agent": userAgent || "Mozilla/5.0 (compatible; LocalSiteAudit/1.0; +https://apify.com)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-GB,en;q=0.8",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const ms = Date.now() - t0;
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const next = checkUrl(new URL(res.headers.get("location"), url).toString());
      if (!next) throw new Error("redirects somewhere this audit won't follow");
      url = next;
      continue;
    }
    const reader = res.body?.getReader();
    let html = "", got = 0;
    const dec = new TextDecoder();
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      html += dec.decode(value, { stream: true });
      if (got > MAX_BYTES) { reader.cancel(); break; }
    }
    return { status: res.status, html, ms, finalUrl: url, headers: Object.fromEntries(res.headers) };
  }
  throw new Error("too many redirects");
}
