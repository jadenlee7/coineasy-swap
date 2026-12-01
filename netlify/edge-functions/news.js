const PRESET_QUERIES = {
  ant: '("안트로픽" OR "Anthropic") AI',
  nvdax: '("엔비디아" OR "NVIDIA") NVDA',
  tslax: '("테슬라" OR "Tesla") TSLA',
  spyx: '"S&P 500" 증시',
  openai: '("OpenAI" OR "오픈AI") ChatGPT',
  spcxc: '("SpaceX" OR "스페이스X") 스타십',
  vvv: '("Venice Token" OR "Venice AI") VVV',
  pengu: '("Pudgy Penguins" OR "PENGU")',
  virtual: '"Virtuals Protocol" VIRTUAL',
  zora: '"Zora" Base crypto',
  jup: '"Jupiter" JUP Solana',
};

const CORS_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "netlify-vary": "query=asset|q",
};

function decodeXml(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 31 ? String.fromCodePoint(code) : "";
    })
    .trim();
}

function parseRssItems(xml, maxItems = 2) {
  const items = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(xml)) !== null && items.length < maxItems) {
    const block = match[1];
    const rawTitle = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "");
    const link = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || "");
    const source = decodeXml((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || "");
    const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || "");
    if (!rawTitle || !link.startsWith("https://news.google.com/")) continue;
    let cleanTitle = rawTitle;
    if (source && cleanTitle.endsWith(" - " + source)) {
      cleanTitle = cleanTitle.slice(0, -(source.length + 3)).trim();
    }
    let shortDate = "";
    const parsedTs = Date.parse(pubDate);
    if (!Number.isNaN(parsedTs)) {
      const d = new Date(parsedTs);
      shortDate = `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}`;
    }
    items.push({
      title: cleanTitle.slice(0, 110),
      url: link,
      source: source.slice(0, 32),
      date: shortDate,
    });
  }
  return items;
}

async function fetchRss(query, lang) {
  const suffix =
    lang === "en"
      ? "&hl=en-US&gl=US&ceid=US:en"
      : "&hl=ko&gl=KR&ceid=KR:ko";
  const url =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent(query + " when:30d") +
    suffix;
  const resp = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0" },
  });
  if (!resp.ok) return [];
  const xml = await resp.text();
  return parseRssItems(xml, 2);
}

export default async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  const url = new URL(request.url);
  const assetKey = String(url.searchParams.get("asset") || "").trim().toLowerCase();
  const rawQuery = String(url.searchParams.get("q") || "")
    .replace(/[\u0000-\u001f<>]/g, " ")
    .trim()
    .slice(0, 64);

  const query = PRESET_QUERIES[assetKey] || (rawQuery ? `${rawQuery} crypto` : "");
  if (!query) {
    return new Response(JSON.stringify({ items: [], moreUrl: "" }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  }

  const moreUrl =
    "https://news.google.com/search?q=" +
    encodeURIComponent(query) +
    "&hl=ko&gl=KR&ceid=KR:ko";

  try {
    let items = await fetchRss(query, "ko");
    if (!items.length) {
      items = await fetchRss(query, "en");
    }
    return new Response(JSON.stringify({ items, moreUrl }), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "cache-control": "public, max-age=300",
        "netlify-cdn-cache-control": "public, max-age=900, stale-while-revalidate=3600",
      },
    });
  } catch {
    return new Response(JSON.stringify({ items: [], moreUrl }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  }
};

export const config = {
  path: "/api/news",
  cache: "manual",
};
