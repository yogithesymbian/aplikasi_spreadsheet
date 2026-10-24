const ASSETS = __ASSET_MANIFEST__;

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const buckets = new Map();

const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": "default-src 'self'; base-uri 'none'; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self'; upgrade-insecure-requests",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY"
});

const CONTENT_TYPES = Object.freeze({
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8"
});

function withSecurityHeaders(headers = {}) {
  return new Headers({ ...SECURITY_HEADERS, ...headers });
}

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: withSecurityHeaders({
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders
    })
  });
}

function isSameOriginRequest(request, url) {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (origin && origin !== url.origin) return false;
  return fetchSite !== "cross-site";
}

function rateLimitKey(request) {
  return request.headers.get("CF-Connecting-IP") || "anonymous";
}

function isRateLimited(request, now = Date.now()) {
  const key = rateLimitKey(request);
  const current = buckets.get(key);
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    buckets.set(key, { count: 1, startedAt: now });
    return false;
  }
  current.count += 1;
  if (buckets.size > 2_000) {
    for (const [bucketKey, value] of buckets) {
      if (now - value.startedAt >= RATE_WINDOW_MS) buckets.delete(bucketKey);
    }
  }
  return current.count > RATE_LIMIT;
}

function readLookup(url) {
  const method = url.searchParams.get("method") || "";
  const name = (url.searchParams.get("name") || "").normalize("NFKC").trim().replace(/\s+/gu, " ");
  const memberId = (url.searchParams.get("memberId") || "").normalize("NFKC").trim().toUpperCase();
  if (!["name", "id", "name_and_id"].includes(method)) return null;
  if (name.length > 120 || memberId.length > 64) return null;
  if ((method === "name" || method === "name_and_id") && name.length < 3) return null;
  if ((method === "id" || method === "name_and_id") && !memberId) return null;
  if (/\p{Cc}/u.test(name) || /\p{Cc}/u.test(memberId)) return null;
  return { method, name, memberId };
}

function publicResult(data) {
  if (!data || data.ok !== true || typeof data.found !== "boolean") return null;
  if (!data.found) return { ok: true, found: false, status: "TIDAK_DITEMUKAN" };
  const displayName = typeof data.displayName === "string" ? data.displayName.slice(0, 120) : "";
  const maskedMemberId = typeof data.maskedMemberId === "string" ? data.maskedMemberId.slice(0, 64) : "";
  if (!displayName) return null;
  return {
    ok: true,
    found: true,
    displayName,
    ...(maskedMemberId ? { maskedMemberId } : {}),
    status: "TERDAFTAR"
  };
}

async function lookup(request, env, url) {
  if (request.method !== "GET") return json({ ok: false, message: "Metode tidak diizinkan." }, 405, { Allow: "GET" });
  if (!isSameOriginRequest(request, url)) return json({ ok: false, message: "Permintaan ditolak." }, 403);
  if (isRateLimited(request)) return json({ ok: false, message: "Terlalu banyak percobaan." }, 429, { "Retry-After": "60" });

  const input = readLookup(url);
  if (!input) return json({ ok: false, message: "Input tidak valid." }, 400);
  if (!env.GOOGLE_APPS_SCRIPT_URL) return json({ ok: false, message: "Layanan belum dikonfigurasi." }, 503);

  let upstreamUrl;
  try {
    upstreamUrl = new URL(env.GOOGLE_APPS_SCRIPT_URL);
    if (upstreamUrl.protocol !== "https:" || upstreamUrl.hostname !== "script.google.com") throw new Error("invalid upstream");
  } catch {
    return json({ ok: false, message: "Layanan belum dikonfigurasi." }, 503);
  }

  upstreamUrl.searchParams.set("method", input.method);
  if (input.name) upstreamUrl.searchParams.set("name", input.name);
  if (input.memberId) upstreamUrl.searchParams.set("memberId", input.memberId);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(upstreamUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("upstream failed");
    const result = publicResult(await response.json());
    if (!result) throw new Error("invalid upstream response");
    return json(result);
  } catch {
    return json({ ok: false, message: "Layanan pencarian sedang bermasalah." }, 502);
  } finally {
    clearTimeout(timeout);
  }
}

function serveAsset(request, url) {
  if (!["GET", "HEAD"].includes(request.method)) {
    return new Response("Method not allowed", { status: 405, headers: withSecurityHeaders({ Allow: "GET, HEAD" }) });
  }
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  const body = ASSETS[path];
  if (body === undefined) return new Response("Not found", { status: 404, headers: withSecurityHeaders() });
  const extension = path.slice(path.lastIndexOf("."));
  const cacheControl = path === "/index.html" || path === "/config.js"
    ? "no-cache"
    : "public, max-age=300";
  return new Response(request.method === "HEAD" ? null : body, {
    headers: withSecurityHeaders({
      "Cache-Control": cacheControl,
      "Content-Type": CONTENT_TYPES[extension] || "application/octet-stream"
    })
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/member") return lookup(request, env, url);
    return serveAsset(request, url);
  }
};
