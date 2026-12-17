import { getStore } from "@netlify/blobs";

const STORE_NAME = "coineasy-swap-funnel";
const TXREF_TTL_MS = 7 * 86400 * 1000;
const EVM_TX_RE = /^0x[0-9a-fA-F]{64}$/;
const SOL_SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{64,96}$/;
const ALLOWED_POST_HOSTS = new Set([
  "squid.coineasy.xyz",
  "squidkorea.netlify.app",
  "jadenlee7.github.io",
  "learn.coineasy.xyz",
  "easyfarm-operator.netlify.app",
]);
const ALLOWED_STAGES = new Set([
  "open",
  "asset_select",
  "wallet_tap",
  "wc_sheet",
  "wallet_connected",
  "verify_tap",
  "squid_inc_click",
]);
const ALLOWED_SURFACES = new Set([
  "tg_miniapp",
  "wallet_browser",
  "mobile_web",
  "desktop_web",
]);

function allowedOriginHeader(request) {
  const origin = String(request.headers.get("origin") || "").trim();
  if (!origin) return "https://squid.coineasy.xyz";
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" && ALLOWED_POST_HOSTS.has(parsed.hostname.toLowerCase())) {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {}
  return "https://squid.coineasy.xyz";
}

function isAllowedPostOrigin(request) {
  const origin = String(request.headers.get("origin") || "").trim();
  const referer = String(request.headers.get("referer") || "").trim();
  for (const raw of [origin, referer]) {
    if (!raw) continue;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" && ALLOWED_POST_HOSTS.has(parsed.hostname.toLowerCase())) {
        return true;
      }
    } catch {}
  }
  return false;
}

function baseHeaders(request) {
  return {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": allowedOriginHeader(request),
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "netlify-vary": "query=days|txref",
    vary: "Origin",
  };
}

function sanitizeTag(raw, fallback = "none") {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return fallback;
  if (/^0x[0-9a-f]{4,}$/i.test(s)) return fallback;
  if (!/^[a-z0-9_-]{1,16}$/.test(s)) return fallback;
  return s;
}

function utcDayString(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date();
  return (
    String(d.getUTCFullYear()) +
    "-" +
    String(d.getUTCMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getUTCDate()).padStart(2, "0")
  );
}

function recentUtcDays(days, now = new Date()) {
  const count = Math.max(1, Math.min(7, Number(days) || 7));
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getTime() - i * 86400 * 1000);
    out.push(utcDayString(d));
  }
  return out;
}

function randomHex8() {
  try {
    const arr = new Uint8Array(4);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, "0");
  }
}

function randomHex12() {
  try {
    const arr = new Uint8Array(6);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return randomHex8() + randomHex8().slice(0, 4);
  }
}

function roundPct(num, den) {
  if (!den || den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function emptyStageCounts() {
  return {
    open: 0,
    asset_select: 0,
    wallet_tap: 0,
    wc_sheet: 0,
    wallet_connected: 0,
    verify_tap: 0,
    squid_inc_click: 0,
  };
}

async function listDayKeys(store, day) {
  const prefix = `events/${day}/`;
  const keys = [];
  const res = await store.list({ prefix, paginate: true });
  if (res && typeof res[Symbol.asyncIterator] === "function") {
    let pages = 0;
    for await (const page of res) {
      pages += 1;
      for (const blob of page?.blobs || []) {
        if (blob?.key) keys.push(blob.key);
        if (keys.length >= 1000) break;
      }
      if (pages >= 2 || keys.length >= 1000) break;
    }
    return keys;
  }
  for (const blob of res?.blobs || []) {
    if (blob?.key) keys.push(blob.key);
    if (keys.length >= 1000) break;
  }
  return keys;
}

export function parseEventKey(key) {
  const parts = String(key || "").split("/");
  if (parts.length !== 3 || parts[0] !== "events") return null;
  const day = parts[1];
  const fields = parts[2].split(".");
  if (fields.length < 6) return null;
  const [stage, surface, asset, wallet, chain] = fields;
  if (!ALLOWED_STAGES.has(stage) || !ALLOWED_SURFACES.has(surface)) return null;
  return {
    day,
    stage,
    surface,
    asset: sanitizeTag(asset),
    wallet: sanitizeTag(wallet),
    chain: sanitizeTag(chain),
  };
}

export function createFunnelHandler({ openStore, nowFn } = {}) {
  const getFunnelStore = openStore || (() => getStore(STORE_NAME));
  const getNow = nowFn || (() => new Date());

  return async (request) => {
    const headers = baseHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { ...headers, "cache-control": "public, max-age=300" },
      });
    }

    if (request.method === "POST") {
      if (!isAllowedPostOrigin(request)) {
        return new Response(JSON.stringify({ ok: false, error: "forbidden_origin" }), {
          status: 403,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }
      let rawText = "";
      try {
        rawText = await request.text();
      } catch {
        return new Response(JSON.stringify({ ok: false, error: "bad_body" }), {
          status: 400,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }
      if (!rawText || rawText.length > 512) {
        return new Response(JSON.stringify({ ok: false, error: "invalid_size" }), {
          status: 400,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }
      let body;
      try {
        body = JSON.parse(rawText);
      } catch {
        return new Response(JSON.stringify({ ok: false, error: "invalid_json" }), {
          status: 400,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }
      const action = String(body?.action || "").trim().toLowerCase();
      if (action === "txref") {
        const tx = String(body?.tx || "").trim();
        if (!SOL_SIG_RE.test(tx) && !EVM_TX_RE.test(tx)) {
          return new Response(JSON.stringify({ ok: false, error: "invalid_tx" }), {
            status: 400,
            headers: { ...headers, "cache-control": "no-store" },
          });
        }
        const ref = randomHex12();
        try {
          const store = getFunnelStore();
          await store.set(`txref/${ref}`, JSON.stringify({ tx, ts: getNow().getTime() }));
        } catch {
          return new Response(JSON.stringify({ ok: false, error: "store_unavailable" }), {
            status: 503,
            headers: { ...headers, "cache-control": "no-store" },
          });
        }
        return new Response(JSON.stringify({ ok: true, ref }), {
          status: 200,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }

      const stage = String(body?.stage || "").trim().toLowerCase();
      if (!ALLOWED_STAGES.has(stage)) {
        return new Response(JSON.stringify({ ok: false, error: "invalid_stage" }), {
          status: 400,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }
      const rawSurface = String(body?.surface || "").trim().toLowerCase();
      const surface = ALLOWED_SURFACES.has(rawSurface) ? rawSurface : "mobile_web";
      const asset = sanitizeTag(body?.asset, "none");
      const wallet = sanitizeTag(body?.wallet, "none");
      const chain = sanitizeTag(body?.chain, "none");

      const now = getNow();
      const day = utcDayString(now);
      const key = `events/${day}/${stage}.${surface}.${asset}.${wallet}.${chain}.${now
        .getTime()
        .toString(36)}-${randomHex8()}`;

      console.log(
        `[coineasy_funnel] stage=${stage} surface=${surface} asset=${asset} wallet=${wallet} chain=${chain}`
      );

      let stored = false;
      try {
        const store = getFunnelStore();
        await store.set(key, "1");
        stored = true;
      } catch {
        stored = false;
      }
      return new Response(JSON.stringify({ ok: true, stored }), {
        status: 202,
        headers: { ...headers, "cache-control": "no-store" },
      });
    }

    if (request.method === "GET") {
      const url = new URL(request.url);
      if (url.searchParams.has("txref")) {
        const txref = String(url.searchParams.get("txref") || "").trim().toLowerCase();
        if (!/^[0-9a-f]{12}$/.test(txref)) {
          return new Response(JSON.stringify({ ok: false, error: "invalid_txref" }), {
            status: 400,
            headers: { ...headers, "cache-control": "no-store" },
          });
        }
        let raw = null;
        try {
          const store = getFunnelStore();
          raw = await store.get(`txref/${txref}`);
        } catch {
          return new Response(JSON.stringify({ ok: false, error: "store_unavailable" }), {
            status: 503,
            headers: { ...headers, "cache-control": "no-store" },
          });
        }
        if (!raw) {
          return new Response(JSON.stringify({ ok: false, error: "not_found" }), {
            status: 404,
            headers: { ...headers, "cache-control": "no-store" },
          });
        }
        let parsed = null;
        try {
          parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        } catch {
          parsed = null;
        }
        const tx = String(parsed?.tx || "").trim();
        const ts = Number(parsed?.ts || 0);
        if (
          (!SOL_SIG_RE.test(tx) && !EVM_TX_RE.test(tx)) ||
          (ts > 0 && getNow().getTime() - ts > TXREF_TTL_MS)
        ) {
          return new Response(JSON.stringify({ ok: false, error: "expired" }), {
            status: 404,
            headers: { ...headers, "cache-control": "no-store" },
          });
        }
        return new Response(JSON.stringify({ ok: true, tx }), {
          status: 200,
          headers: { ...headers, "cache-control": "no-store" },
        });
      }
      const daysReq = Math.max(
        1,
        Math.min(7, Number(url.searchParams.get("days") || "7") || 7)
      );
      const days = recentUtcDays(daysReq, getNow());
      const totals = emptyStageCounts();
      const bySurface = {};
      const byWallet = {};
      const byAsset = {};
      const byDay = [];

      let available = true;
      try {
        const store = getFunnelStore();
        const lists = await Promise.all(days.map((d) => listDayKeys(store, d)));
        for (let i = 0; i < days.length; i++) {
          const day = days[i];
          const dayCounts = emptyStageCounts();
          for (const key of lists[i]) {
            const ev = parseEventKey(key);
            if (!ev) continue;
            totals[ev.stage] += 1;
            dayCounts[ev.stage] += 1;
            if (!bySurface[ev.surface]) {
              bySurface[ev.surface] = emptyStageCounts();
            }
            bySurface[ev.surface][ev.stage] += 1;
            if (
              ev.wallet !== "none" &&
              (ev.stage === "wallet_tap" || ev.stage === "wallet_connected")
            ) {
              byWallet[ev.wallet] = (byWallet[ev.wallet] || 0) + 1;
            }
            if (
              ev.asset !== "none" &&
              (ev.stage === "open" || ev.stage === "asset_select" || ev.stage === "wallet_tap")
            ) {
              byAsset[ev.asset] = (byAsset[ev.asset] || 0) + 1;
            }
          }
          byDay.push({ day, ...dayCounts });
        }
      } catch {
        available = false;
      }

      const tapActions = totals.wallet_tap + totals.wc_sheet;
      const payload = {
        ok: true,
        available,
        days: daysReq,
        window_utc: [days[days.length - 1], days[0]],
        totals,
        conversion: {
          open_to_direct_tap_pct: roundPct(totals.wallet_tap, totals.open),
          open_to_tap_pct: roundPct(tapActions, totals.open),
          open_to_connected_pct: roundPct(totals.wallet_connected, totals.open),
          tap_to_connected_pct: roundPct(totals.wallet_connected, tapActions),
          open_to_squid_inc_pct: roundPct(totals.squid_inc_click, totals.open),
        },
        by_surface: bySurface,
        by_wallet: byWallet,
        by_asset: byAsset,
        by_day: byDay,
      };
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: {
          ...headers,
          "cache-control": "public, max-age=60",
          "netlify-cdn-cache-control": "public, max-age=60, stale-while-revalidate=300",
          "netlify-vary": "query=days|txref",
        },
      });
    }

    return new Response(JSON.stringify({ ok: false, error: "method_not_allowed" }), {
      status: 405,
      headers: { ...headers, "cache-control": "no-store" },
    });
  };
}

export default createFunnelHandler();

export const config = {
  path: "/api/funnel",
  cache: "manual",
};
