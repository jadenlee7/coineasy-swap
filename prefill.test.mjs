import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const { resolve, encodeListingStartApp } = createRequire(import.meta.url)("./prefill.js");

const BASE_ETH = {
  address: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  chainId: "8453",
};
const ARB_USDC = {
  address: "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
  chainId: "42161",
};

test("valid camelCase params prefill both sides and the human amount", () => {
  const result = resolve(
    "?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=25"
  );
  assert.deepEqual(result, { from: BASE_ETH, to: ARB_USDC, amount: "25" });
});

test("snake_case params are accepted", () => {
  const result = resolve(
    "from_chain=Ethereum&from_token=USDC&to_chain=Optimism&to_token=ETH"
  );
  assert.deepEqual(result, {
    from: {
      address: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      chainId: "1",
    },
    to: {
      address: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      chainId: "10",
    },
  });
});

test("names are case-insensitive and trimmed", () => {
  const result = resolve("?fromChain= polygon &fromToken=usdc&toChain=BASE&toToken=Eth");
  assert.equal(result.from.chainId, "137");
  assert.equal(result.from.address, "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359");
  assert.equal(result.to.chainId, "8453");
});

test("polygon ETH maps to WETH, not native POL", () => {
  const result = resolve("?fromChain=Polygon&fromToken=ETH&toChain=Base&toToken=USDC");
  assert.equal(result.from.address, "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619");
  assert.equal(result.from.chainId, "137");
});

test("missing, partial, or unknown params do not produce a prefill", () => {
  assert.equal(resolve(""), null);
  assert.equal(resolve("?amount=10"), null);
  assert.equal(resolve("?fromChain=Base&fromToken=ETH&amount=1"), null);
  assert.equal(
    resolve("?fromChain=Solana&fromToken=ETH&toChain=Base&toToken=USDC"),
    null
  );
  assert.equal(
    resolve("?fromChain=Base&fromToken=DAI&toChain=Base&toToken=USDC"),
    null
  );
  assert.equal(
    resolve("?fromChain=56&fromToken=ETH&toChain=8453&toToken=USDC"),
    null
  );
  assert.equal(
    resolve(
      "?fromChain=Base&fromToken=0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef&toChain=Base&toToken=USDC"
    ),
    null
  );
});

const SQUID_NATIVE_ETH = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";
const ARB_USDC_MIXED = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";

test("numeric chain ids and token addresses map to the allowlist", () => {
  const result = resolve(
    `?fromChain=8453&toChain=42161&fromToken=${SQUID_NATIVE_ETH}&toToken=${ARB_USDC_MIXED}&amount=100`
  );
  assert.deepEqual(result, { from: BASE_ETH, to: ARB_USDC, amount: "100" });
  assert.equal(JSON.stringify(result).includes(SQUID_NATIVE_ETH), false);
  assert.equal(JSON.stringify(result).includes(ARB_USDC_MIXED), false);
});

test("numeric chain ids still accept token symbols", () => {
  assert.deepEqual(
    resolve("?fromChain=8453&fromToken=ETH&toChain=42161&toToken=USDC"),
    { from: BASE_ETH, to: ARB_USDC }
  );
});

test("an allowlisted address is accepted only on its own chain", () => {
  assert.equal(
    resolve(
      "?fromChain=1&fromToken=0x833589fcd6edb6e08f4c7c32d4f71b54bda02913&toChain=8453&toToken=ETH"
    ),
    null
  );
  assert.equal(
    resolve(
      "?fromChain=137&fromToken=0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee&toChain=8453&toToken=USDC"
    ),
    null
  );
  assert.equal(
    resolve(
      "?fromChain=42161&fromToken=0xff970a61a04b1ca14834a43f5de4533ebddb5cc8&toChain=8453&toToken=ETH"
    ),
    null
  );
});

test("polygon WETH address maps to the allowlisted ETH entry", () => {
  const result = resolve(
    "?fromChain=137&fromToken=0x7ceB23FD6BC0adD59E62ac25578270cfF1b9f619&toChain=10&toToken=ETH"
  );
  assert.equal(result.from.address, "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619");
  assert.equal(result.from.chainId, "137");
  assert.equal(
    JSON.stringify(result).includes("0x7ceB23FD6BC0adD59E62ac25578270cfF1b9f619"),
    false
  );
});

test("caller-supplied addresses are never copied into the result", () => {
  const injected = "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef";
  const result = resolve(
    `?fromChain=Base&fromToken=ETH&toChain=Base&toToken=USDC&amount=${injected}&fromAddress=${injected}`
  );
  assert.equal(JSON.stringify(result).includes(injected), false);
  assert.equal(result.amount, undefined);
  assert.equal(result.to.address, "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913");
});

test("amount aliases are human units and invalid amounts are dropped", () => {
  assert.equal(
    resolve("?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&fromAmount=12.50")
      .amount,
    "12.5"
  );
  assert.equal(
    resolve("?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&from_amount=0.010")
      .amount,
    "0.01"
  );
  assert.equal(
    resolve("?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=0").amount,
    undefined
  );
  assert.equal(
    resolve("?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=-1").amount,
    undefined
  );
  assert.equal(
    resolve("?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=1e2").amount,
    undefined
  );
  assert.equal(
    resolve("?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=1000000000000000000")
      .amount,
    undefined
  );
  const assetsOnly = resolve(
    "?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=foo"
  );
  assert.deepEqual(assetsOnly, { from: BASE_ETH, to: ARB_USDC });
});

function encodeStart(query) {
  return Buffer.from(query, "utf8").toString("base64url");
}

test("telegram start_param accepts a query string or its base64url form", () => {
  const query = "fromChain=8453&fromToken=ETH&toChain=42161&toToken=USDC&amount=0.25";
  const expected = { from: BASE_ETH, to: ARB_USDC, amount: "0.25" };
  assert.deepEqual(resolve("", query), expected);
  assert.deepEqual(resolve("?tgWebAppPlatform=tdesktop", encodeStart(query)), expected);
  assert.deepEqual(
    resolve("", encodeStart(JSON.stringify({
      fromChain: "8453",
      fromToken: "ETH",
      toChain: "42161",
      toToken: "USDC",
      amount: "0.25",
    }))),
    expected
  );
});

test("explicit query params win over start_param and unknown tokens still fail", () => {
  const start = "fromChain=Ethereum&fromToken=ETH&toChain=Optimism&toToken=ETH&amount=9";
  const result = resolve(
    "?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=2",
    start
  );
  assert.deepEqual(result, { from: BASE_ETH, to: ARB_USDC, amount: "2" });
  assert.equal(
    resolve("", "fromChain=Solana&fromToken=ETH&toChain=Base&toToken=USDC&amount=1"),
    null
  );
  assert.equal(resolve("?tgWebAppStartParam=not-a-payload"), null);
});

test("index.html keeps the integrator line and only disables saved state for a prefill", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const original = execFileSync("git", ["show", "HEAD:index.html"], { encoding: "utf8" });
  const line = (source) => source.split("\n").filter((entry) => entry.includes("integratorId"));
  assert.deepEqual(line(html), line(original));
  assert.equal(line(html).length, 1);
  assert.match(html, /loadPreviousStateFromLocalStorage:\s*true/);
  assert.match(html, /if \(prefill\) \{[\s\S]*loadPreviousStateFromLocalStorage = false/);
  assert.equal(html.includes("console."), false);
  assert.match(html, /src="prefill\.js"/);
});

function widgetBoot(search, startParam) {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const inline = html.match(/<script src="prefill\.js"><\/script>\s*<script>([\s\S]*?)<\/script>/);
  assert.ok(inline, "inline widget script not found");
  const window = {
    location: { search },
    CoinEasySquidPrefill: { resolve },
    Telegram: startParam
      ? {
          WebApp: {
            ready() {},
            expand() {},
            initDataUnsafe: { start_param: startParam },
          },
        }
      : undefined,
  };
  const document = {
    getElementById() {
      throw new Error("the boot script must not touch the DOM");
    },
  };
  const fn = new Function("window", "document", inline[1]);
  fn(window, document);
  const payload = JSON.parse(JSON.stringify(window.__coineasyBoot));
  delete payload.config.integratorId;
  return { payload };
}

function widgetConfig(search, startParam) {
  return widgetBoot(search, startParam).payload.config;
}

test("page config without params keeps saved state and has no initial assets", () => {
  const config = widgetConfig("");
  assert.equal(config.loadPreviousStateFromLocalStorage, true);
  assert.equal("initialAssets" in config, false);
  assert.equal(config.themeType, "dark");
});

test("page config with valid params sets initialAssets, amount, and skips saved state", () => {
  const boot = widgetBoot(
    "?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=12.5"
  );
  assert.equal(boot.payload.config.loadPreviousStateFromLocalStorage, false);
  assert.deepEqual(boot.payload.config.initialAssets, { from: BASE_ETH, to: ARB_USDC });
  assert.equal(boot.payload.amount, "12.5");
  assert.equal(JSON.stringify(boot.payload.config.initialAssets).includes("12.5"), false);
});

test("page config accepts the bot's numeric chain and address link", () => {
  const boot = widgetBoot(
    `?fromChain=8453&toChain=42161&fromToken=${SQUID_NATIVE_ETH}&toToken=${ARB_USDC_MIXED}&amount=100`
  );
  assert.equal(boot.payload.config.loadPreviousStateFromLocalStorage, false);
  assert.deepEqual(boot.payload.config.initialAssets, { from: BASE_ETH, to: ARB_USDC });
  assert.equal(boot.payload.amount, "100");
  assert.equal(JSON.stringify(boot.payload.config.initialAssets).includes(SQUID_NATIVE_ETH), false);
});

test("page config reads a telegram start_param when the URL has no swap query", () => {
  const boot = widgetBoot(
    "",
    "fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=3"
  );
  assert.deepEqual(boot.payload.config.initialAssets, { from: BASE_ETH, to: ARB_USDC });
  assert.equal(boot.payload.amount, "3");
});

test("page config ignores an invalid pair and keeps saved state", () => {
  const boot = widgetBoot("?fromChain=Base&fromToken=ETH&toChain=Solana&toToken=ETH&amount=3");
  assert.equal(boot.payload.config.loadPreviousStateFromLocalStorage, true);
  assert.equal("initialAssets" in boot.payload.config, false);
  assert.equal(boot.payload.amount, "");
});

const BASE_USDC = {
  address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  chainId: "8453",
};
const ARB_ETH = {
  address: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  chainId: "42161",
};

test("telegram start_param accepts a compact chain-token-amount payload", () => {
  const expected = { from: BASE_USDC, to: ARB_ETH, amount: "100" };
  assert.deepEqual(resolve("", "8453-USDC-42161-ETH-100"), expected);
  assert.equal(resolve("", "8453-USDC-42161-ETH-0p05").amount, "0.05");
  assert.equal(resolve("", "999999-USDC-8453-ETH-1"), null);
  assert.equal(resolve("", "56-USDC-8453-ETH-1").from.chainId, "56");
});

test("page config reads a compact telegram start_param", () => {
  const boot = widgetBoot("", "8453-USDC-42161-ETH-100");
  assert.deepEqual(boot.payload.config.initialAssets, { from: BASE_USDC, to: ARB_ETH });
  assert.equal(boot.payload.amount, "100");
});

test("a short custody and fee notice sits directly above the widget", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("./page.css", import.meta.url), "utf8");
  const notice = "본 화면은 Squid 프로토콜 비수탁 위젯 인터페이스이며, CoinEasy는 자금을 보관하거나 매매를 중개·권유하지 않아요. (위젯 라우팅 수수료 0.25% 포함)";
  const marker = `<p class="notice">${notice}</p>`;
  const noticeAt = html.indexOf(marker);
  assert.equal((html.match(/class="notice"/g) || []).length, 1);
  assert.ok(noticeAt > 0);
  assert.match(
    html.slice(noticeAt + marker.length),
    /^\s*(<section class="card card-primary"[\s\S]*?<\/section>\s*)?(<p class="wallet-browser-hint"[\s\S]*?<\/p>\s*)?(<div class="amount-presets"[\s\S]*?<\/div>\s*)?<main id="squid-root"/
  );
  for (const word of ["공식", "안전", "수익", "이자", "예치", "APY", "APR", "yield"]) {
    assert.equal(notice.toLowerCase().includes(word.toLowerCase()), false, word);
  }
  const id = html.match(/integratorId:\s*"([^"]+)"/)[1];
  const visible = html.replace(/<script[\s\S]*?<\/script>/gi, "");
  assert.equal(visible.includes(id), false);
  assert.equal(visible.includes(notice), true);
  assert.equal(/0x[a-fA-F0-9]{40}/.test(visible), false);
  assert.match(css, /\.notice \{[^}]*font-size:\s*12px/);
  assert.equal(/\.notice \{[^}]*background/.test(css), false);
});

test("the buy tab is disabled in the widget config", () => {
  for (const [search, start] of [["", ""], ["?fromChain=Base&fromToken=ETH&toChain=Arbitrum&toToken=USDC&amount=1", ""]]) {
    const config = widgetConfig(search, start);
    assert.equal(config.tabs.swap, true);
    assert.equal(config.tabs.buy, false);
    assert.equal(config.tabs.send, false);
  }
});

test("the widget mounts in index.html with no iframe, after the boot script", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.equal(/<iframe/i.test(html), false);
  assert.match(html, /<main id="squid-root"/);
  const bootAt = html.indexOf("window.__coineasyBoot =");
  const mountAt = html.indexOf('<script src="squid-mount.js"></script>');
  assert.ok(bootAt > 0 && mountAt > bootAt, "squid-mount.js must load after the boot script");
  assert.ok(
    html.indexOf("telegram-web-app.js") < mountAt,
    "Telegram script must load before the widget so wallet links use the Telegram path"
  );
});

test("the old widget.html entry forwards to index.html with the same query", () => {
  const widget = readFileSync(new URL("./widget.html", import.meta.url), "utf8");
  assert.match(widget, /location\.replace\("\.\/" \+ window\.location\.search/);
});

test("the mounted widget bundle does not repeat the integrator id", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const widget = readFileSync(new URL("./widget.html", import.meta.url), "utf8");
  const bundle = readFileSync(new URL("./squid-mount.js", import.meta.url), "utf8");
  const entry = readFileSync(new URL("./mount-entry.js", import.meta.url), "utf8");
  const page = readFileSync(new URL("./page.js", import.meta.url), "utf8");
  const id = html.match(/integratorId:\s*"([^"]+)"/)[1];
  for (const source of [widget, bundle, entry, page]) {
    assert.equal(source.includes(id), false);
  }
  assert.match(entry, /fromPrice/);
  assert.match(entry, /__coineasyBoot/);
  assert.equal(html.includes("studio.squidrouter.com"), false);
  assert.equal(html.includes("console."), false);
  assert.equal(page.includes("console."), false);
});

function loadPage(options = {}) {
  const page = readFileSync(new URL("./page.js", import.meta.url), "utf8");
  const opened = [];
  const assigned = [];
  const timers = [];
  const listeners = {};
  const help = { hidden: false };
  const primary = { hidden: true };
  const secondary = { hidden: true };
  const hidden = { value: options.hidden ?? false };
  const replaced = [];
  const perfCallbacks = [];
  const initOrigin = options.origin || "https://squid.coineasy.xyz";
  const initHost = new URL(initOrigin).hostname;
  const location = {
    origin: initOrigin,
    hostname: initHost,
    pathname: "/",
    search: "?fromChain=8453&amount=100",
    hash: "",
    assign(url) { assigned.push(url); },
    replace(url) { replaced.push(url); },
  };
  Object.defineProperty(location, "href", {
    get() { return location.origin + location.pathname + location.search; },
    set(url) { assigned.push(url); },
  });
  const platform = options.platform === undefined ? "ios" : options.platform;
  const window = {
    location,
    PerformanceObserver: function (cb) {
      this.observe = () => { perfCallbacks.push(cb); };
    },
    Telegram: platform == null ? undefined : { WebApp: {
      platform,
      openLink: (url, opts) => opened.push({ url, opts }),
    } },
    open: (url) => {
      if (options.forbidOpen) throw new Error("must not use window.open in Telegram");
      opened.push({ url, opts: "window.open" });
      return null;
    },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    addEventListener: (type, fn) => { (listeners["win:" + type] ||= []).push(fn); },
    matchMedia: (query) => ({ matches: options.mobileWidth === true && String(query).includes("640") }),
  };
  if (options.ethereum) window.ethereum = options.ethereum;
  const walletRows = options.walletRows || [];
  const walletList = {
    children: walletRows,
    contains(node) {
      return walletRows.some((row) => row === node || row.titleEl === node);
    },
    querySelector: () => null,
  };
  const walletInput = {
    parentElement: { parentElement: { querySelector: (sel) => sel === "ul" ? walletList : null } },
  };
  const elementsById = { "wallet-help": help, "wallet-primary": primary, "wallet-wc-secondary": secondary };
  const bodyChildren = [];
  function recordId(el) { if (el && el.id) elementsById[el.id] = el; }
  function makeEl(tag) {
    const el = {
      tagName: String(tag).toUpperCase(),
      id: "",
      className: "",
      hidden: false,
      _html: "",
      textContent: "",
      value: "",
      style: {},
      children: [],
      firstChild: null,
      parentNode: null,
      isConnected: true,
      attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; if (k === "id") { this.id = v; recordId(this); } },
      getAttribute(k) { return this.attrs[k] || (k === "id" ? this.id : ""); },
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) || (k === "id" && !!this.id); },
      appendChild(child) { this.children.push(child); child.parentNode = this; this.firstChild = this.children[0]; return child; },
      insertBefore(child, _ref) { this.children.unshift(child); child.parentNode = this; this.firstChild = this.children[0]; return child; },
      removeAttribute(k) { delete this.attrs[k]; },
      focus() {},
      select() {},
      scrollIntoView() {},
      querySelector(sel) {
        if (sel && sel.startsWith("#")) return elementsById[sel.slice(1)] || null;
        return null;
      },
    };
    Object.defineProperty(el, "id", {
      get() { return this._id || ""; },
      set(v) { this._id = v; recordId(this); },
      configurable: true,
    });
    Object.defineProperty(el, "innerHTML", {
      get() { return this._html || ""; },
      set(v) {
        this._html = String(v);
        if (!this._html) {
          this.children = [];
          this.firstChild = null;
        }
        for (const match of this._html.matchAll(/id="([^"]+)"/g)) {
          if (!elementsById[match[1]]) {
            const child = makeEl("div");
            child.id = match[1];
            elementsById[match[1]] = child;
          }
        }
      },
      configurable: true,
    });
    return el;
  }
  const body = makeEl("body");
  body.appendChild = function (child) { bodyChildren.push(child); child.parentNode = body; return child; };
  body.insertBefore = function (child) { bodyChildren.unshift(child); child.parentNode = body; return child; };
  const helpParent = { insertBefore(child) { bodyChildren.unshift(child); child.parentNode = this; return child; } };
  help.parentNode = helpParent;
  const document = {
    hidden: hidden.value,
    documentElement: { _dummy: true },
    body,
    addEventListener: (type, fn, opts) => {
      const key = type + ((opts === true || (opts && opts.capture)) ? ".capture" : "");
      listeners[key] = fn;
    },
    getElementById: (id) => elementsById[id] || null,
    querySelectorAll: (sel) => sel === 'input[placeholder="Select your wallet"]' ? [walletInput] : [],
    querySelector: (sel) => (sel && sel.startsWith("#") ? (elementsById[sel.slice(1)] || null) : null),
    createElement: (tag) => makeEl(tag),
    execCommand: (cmd) => { listeners.execCommand = cmd; return true; },
  };
  document.elementsById = elementsById;
  document.bodyChildren = bodyChildren;
  Object.defineProperty(document, "hidden", { get() { return hidden.value; }, set(v) { hidden.value = v; } });
  if (options.withObserver) {
    window.MutationObserver = class {
      constructor(fn) { this.fn = fn; }
      observe() { this.fn(); }
    };
  }
  new Function("window", "document", page)(window, document);
  const clickKind = (kind) => listeners.click({
    preventDefault() {},
    target: { closest: () => ({ getAttribute: () => kind, hasAttribute: () => false }) },
  });
  const clickPrimary = (kind) => listeners.click({
    preventDefault() {},
    target: {
      closest: () => ({
        getAttribute: (name) => (name === "data-open" ? kind : name === "data-wallet-browser" ? "1" : ""),
        hasAttribute: (name) => name === "data-wallet-browser" || name === "data-open",
      }),
    },
  });
  const full = "https://squid.coineasy.xyz/?fromChain=8453&amount=100";
  function emitResourceUrl(name) {
    perfCallbacks.forEach((cb) => cb({ getEntries: () => [{ name }] }));
  }
  return { opened, assigned, replaced, emitResourceUrl, timers, listeners, help, primary, secondary, hidden, walletRows, walletList, clickKind, clickPrimary, full, window, document, runTimers() { timers.splice(0).forEach((t) => t.fn()); } };
}

test("inside Telegram, wallet buttons try the native app scheme first", () => {
  const { clickKind, assigned, opened, full } = loadPage({ forbidOpen: true, hidden: false });
  clickKind("metamask");
  clickKind("trust");
  clickKind("okx");
  clickKind("browser");
  assert.deepEqual(assigned, [
    "metamask://dapp/squid.coineasy.xyz/?fromChain=8453&amount=100",
    "trust://open_url?coin_id=60&url=" + encodeURIComponent(full),
    "okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(full),
  ]);
  assert.deepEqual(opened, [{ url: full, opts: { try_instant_view: false } }]);
});

test("if the native app does not open, Telegram falls back to the https universal link", () => {
  const env = loadPage({ forbidOpen: true, hidden: false });
  env.clickKind("okx");
  env.clickKind("metamask");
  env.clickKind("trust");
  assert.equal(env.opened.length, 0);
  env.runTimers();
  const full = env.full;
  assert.deepEqual(env.opened, [
    { url: "https://web3.okx.com/download?deeplink=" + encodeURIComponent("okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(full)), opts: { try_instant_view: false } },
    { url: "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=100", opts: { try_instant_view: false } },
    { url: "https://link.trustwallet.com/open_url?coin_id=60&url=" + encodeURIComponent(full), opts: { try_instant_view: false } },
  ]);
  env.timers.forEach((t) => assert.equal(t.ms, 1500));
});

test("the https fallback is skipped when the wallet app has already taken over", () => {
  const env = loadPage({ forbidOpen: true, hidden: true });
  env.clickKind("okx");
  env.runTimers();
  assert.deepEqual(env.assigned, ["okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(env.full)]);
  assert.deepEqual(env.opened, []);
});

test("outside Telegram, wallet buttons use the https universal link", () => {
  const env = loadPage({ platform: "unknown" });
  env.clickKind("metamask");
  env.clickKind("trust");
  env.clickKind("okx");
  env.clickKind("browser");
  assert.deepEqual(env.assigned, []);
  assert.deepEqual(env.opened.map((x) => x.url), [
    "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=100",
    "https://link.trustwallet.com/open_url?coin_id=60&url=" + encodeURIComponent(env.full),
    "https://web3.okx.com/download?deeplink=" + encodeURIComponent("okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(env.full)),
    env.full,
  ]);
  env.opened.forEach((x) => assert.equal(x.opts, "window.open"));
});

test("inside Telegram, real wallet rows stay visible and open official https links synchronously via openLink", () => {
  const rows = ["WalletConnect", "MetaMask", "Coinbase Wallet", "Browser Extension", "OKX Wallet", "Phantom", "Solflare"].map((name) => {
    const titleEl = { textContent: name, parentElement: null };
    const row = {
      textContent: name,
      style: { display: "" },
      attrs: {},
      titleEl,
      querySelector: (sel) => sel === ".tw-text-grey-300" ? titleEl : null,
      setAttribute(k, v) { this.attrs[k] = v; },
      parentElement: null,
    };
    titleEl.parentElement = row;
    return row;
  });
  const env = loadPage({ forbidOpen: true, hidden: false, walletRows: rows, withObserver: true });
  assert.equal(rows[0].style.display, "");
  assert.equal(rows[1].style.display, "");
  assert.equal(rows[2].style.display, "");
  assert.equal(rows[3].style.display, "none");
  assert.equal(rows[4].style.display, "");
  assert.equal(rows[5].style.display, "");
  assert.equal(rows[6].style.display, "");
  assert.equal(rows[3].attrs["data-coineasy-hidden"], "1");

  const ev = { prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, target: rows[1].titleEl };
  env.listeners["click.capture"](ev);
  assert.equal(ev.prevented, true);
  assert.equal(ev.stopped, true);
  assert.deepEqual(env.assigned, []);
  assert.deepEqual(env.opened, [
    { url: "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=100", opts: { try_instant_view: false } },
  ]);
});

test("inside Telegram, window.open https links go through openLink so WalletConnect can hand off", () => {
  const env = loadPage({ forbidOpen: true });
  const ret = env.window.open("https://example-wallet.app/open", "_blank");
  assert.equal(ret, null);
  assert.deepEqual(env.opened, [{ url: "https://example-wallet.app/open", opts: { try_instant_view: false } }]);
});

test("inside Telegram, a WalletConnect URI opens a QR and copy panel instead of a custom scheme", () => {
  const env = loadPage({ forbidOpen: true });
  const wcUri = "wc:abcd1234-5678-90ef-abcd-1234567890ab@2?relay-protocol=irn&symKey=00";
  assert.equal(env.window.open("metamask://wc?uri=" + encodeURIComponent(wcUri)), null);
  assert.deepEqual(env.assigned, []);
  const panel = env.document.getElementById("coineasy-wc");
  assert.ok(panel);
  assert.equal(panel.hidden, false);
  assert.equal(env.document.getElementById("coineasy-wc-uri").value, wcUri);
  assert.match(panel.innerHTML, /WalletConnect/);
  assert.match(panel.innerHTML, /URI 복사/);
  assert.match(panel.innerHTML, /MetaMask로 연결/);
  assert.match(panel.innerHTML, /OKX로 연결/);
  assert.match(panel.innerHTML, /Trust로 연결/);
});

test("WalletConnect panel buttons open official https universal links through openLink", () => {
  const env = loadPage({ forbidOpen: true });
  const wcUri = "wc:abcd1234-5678-90ef-abcd-1234567890ab@2?relay-protocol=irn&symKey=00";
  env.window.open("https://metamask.app.link/wc?uri=" + encodeURIComponent(wcUri));
  assert.deepEqual(env.opened, []);
  const clickWc = (attr, value) => env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) => {
        if (sel.includes("data-wc")) {
          return {
            hasAttribute: (name) => name === attr,
            getAttribute: (name) => (name === "data-wc" ? value : ""),
          };
        }
        return null;
      },
    },
  });
  clickWc("data-wc", "metamask");
  clickWc("data-wc", "okx");
  clickWc("data-wc", "trust");
  const enc = encodeURIComponent(wcUri);
  assert.deepEqual(env.opened, [
    { url: "https://metamask.app.link/wc?uri=" + enc, opts: { try_instant_view: false } },
    { url: "https://www.okx.com/download?deeplink=" + encodeURIComponent("okx://main/wc?uri=" + enc), opts: { try_instant_view: false } },
    { url: "https://link.trustwallet.com/wc?uri=" + enc, opts: { try_instant_view: false } },
  ]);
});

test("index.html loads the QR helper before page.js", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const qrAt = html.indexOf('src="qrcode-lite.js"');
  const pageAt = html.indexOf('src="page.js"');
  assert.ok(qrAt > -1 && pageAt > qrAt);
});

test("listing buttons prefill EVM destination token contracts on allowlisted and other EVM chains", () => {
  const zoraBase = "0x1111111111111111111111111111111111111111";
  const bnbMixed = "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01";
  const baseBoot = widgetBoot(
    `?fromChain=8453&fromToken=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&toChain=8453&toToken=${zoraBase}&amount=5`
  );
  assert.equal(baseBoot.payload.config.loadPreviousStateFromLocalStorage, false);
  assert.deepEqual(baseBoot.payload.config.initialAssets, {
    from: BASE_USDC,
    to: { address: zoraBase, chainId: "8453" },
  });
  assert.equal(baseBoot.payload.amount, "5");

  const bnb = resolve(
    `?fromChain=8453&fromToken=USDC&toChain=56&toToken=${bnbMixed}&amount=5`
  );
  assert.deepEqual(bnb, {
    from: BASE_USDC,
    to: { address: bnbMixed.toLowerCase(), chainId: "56" },
    amount: "5",
  });
});

test("listing buttons prefill Solana, Sui, Cosmos, XRPL, and Stellar destination addresses with exact required case", () => {
  const antMint = "GpzTUBLEPTFL6S8L8rDY2ABXS9FaXq13cy8UtdYppump";
  for (const solChain of ["solana-mainnet-beta", "solana", "SOL"]) {
    const res = resolve(
      `?fromChain=8453&fromToken=USDC&toChain=${solChain}&toToken=${antMint}&amount=5`
    );
    assert.deepEqual(res, {
      from: BASE_USDC,
      to: { address: antMint, chainId: "solana-mainnet-beta" },
      amount: "5",
    });
  }

  const suiCoin = "0x66EE42c6126957171da98e382fc27e1b03f4d37b1520e56e69752b22af10b56c::mbtc::MBTC";
  assert.deepEqual(
    resolve(`?fromChain=8453&fromToken=USDC&toChain=sui-mainnet&toToken=${suiCoin}&amount=5`),
    {
      from: BASE_USDC,
      to: {
        address: "0x66ee42c6126957171da98e382fc27e1b03f4d37b1520e56e69752b22af10b56c::mbtc::MBTC",
        chainId: "sui-mainnet",
      },
      amount: "5",
    }
  );

  const ibcDenom = "ibc/8feFae6aecf6e2a255585617f781f35a8d5709a545a804482a261c0c9548a9d3";
  assert.deepEqual(
    resolve(`?fromChain=42161&fromToken=USDC&toChain=osmosis-1&toToken=${ibcDenom}&amount=5`),
    {
      from: ARB_USDC,
      to: { address: "ibc/" + ibcDenom.slice(4).toUpperCase(), chainId: "osmosis-1" },
      amount: "5",
    }
  );

  const xrplToken = "5745544800000000000000000000000000000000.rfmS3zqrQrka8wVyhXifEeyTwe8AMz2Yhw";
  assert.deepEqual(
    resolve(`?fromChain=8453&fromToken=USDC&toChain=xrpl-mainnet&toToken=${xrplToken}&amount=5`),
    {
      from: BASE_USDC,
      to: { address: xrplToken, chainId: "xrpl-mainnet" },
      amount: "5",
    }
  );

  const stellarToken = "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA";
  assert.deepEqual(
    resolve(`?fromChain=8453&fromToken=USDC&toChain=stellar-mainnet&toToken=${stellarToken}&amount=5`),
    {
      from: BASE_USDC,
      to: { address: stellarToken, chainId: "stellar-mainnet" },
      amount: "5",
    }
  );
});

test("source tokens stay strictly allowlisted and malformed destination tokens are rejected", () => {
  const zoraBase = "0x1111111111111111111111111111111111111111";
  assert.equal(
    resolve(`?fromChain=8453&fromToken=${zoraBase}&toChain=8453&toToken=USDC&amount=5`),
    null
  );
  assert.equal(
    resolve("?fromChain=8453&fromToken=USDC&toChain=8453&toToken=0x0000000000000000000000000000000000000000&amount=5"),
    null
  );
  assert.equal(
    resolve("?fromChain=8453&fromToken=USDC&toChain=8453&toToken=ZORA&amount=5"),
    null
  );
  assert.equal(
    resolve("?fromChain=8453&fromToken=USDC&toChain=solana-mainnet-beta&toToken=ANT&amount=5"),
    null
  );
  assert.equal(
    resolve("?fromChain=8453&fromToken=USDC&toChain=1&toToken=0x833589fcd6edb6e08f4c7c32d4f71b54bda02913&amount=5"),
    null
  );
  assert.equal(
    resolve("?fromChain=__proto__&fromToken=toString&toChain=constructor&toToken=prototype&amount=5"),
    null
  );
});

test("mobile markup puts OKX first and keeps a short open-in-wallet line", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const start = html.indexOf('id="wallet-primary"');
  const end = html.indexOf("</section>", start);
  const block = html.slice(start, end);
  assert.ok(start > 0 && start < html.indexOf('id="squid-root"'));
  assert.match(block, /지갑 앱 안에서 열면 연결과 서명이 지갑에서 바로 진행됩니다/);
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(block), false);
  const order = ["OKX 앱에서 열기", "MetaMask 앱에서 열기", "Trust 앱에서 열기"].map((label) => block.indexOf(label));
  assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < order[2]);
  assert.match(block, /data-open="okx"[^>]*data-wallet-browser="1"/);
  assert.match(html, /id="wallet-wc-secondary"/);
  assert.match(html, /id="wallet-help"/);
});

test("Telegram iOS shows open-in-wallet first and keeps the desktop help hidden", () => {
  const env = loadPage({ platform: "ios" });
  assert.equal(env.primary.hidden, false);
  assert.equal(env.secondary.hidden, false);
  assert.equal(env.help.hidden, true);
});

test("Telegram desktop keeps the existing help card and hides the mobile buttons", () => {
  const env = loadPage({ platform: "tdesktop" });
  assert.equal(env.primary.hidden, true);
  assert.equal(env.secondary.hidden, true);
  assert.equal(env.help.hidden, false);
});

test("a narrow phone outside Telegram also shows the open-in-wallet buttons", () => {
  const env = loadPage({ platform: "unknown", mobileWidth: true });
  assert.equal(env.primary.hidden, false);
  assert.equal(env.secondary.hidden, false);
  assert.equal(env.help.hidden, true);
});

test("a wide desktop outside Telegram keeps the existing layout", () => {
  const env = loadPage({ platform: "unknown" });
  assert.equal(env.primary.hidden, true);
  assert.equal(env.secondary.hidden, true);
  assert.equal(env.help.hidden, false);
});

test("already inside a wallet browser hides the open-in-wallet buttons", () => {
  const env = loadPage({ platform: "unknown", mobileWidth: true, ethereum: {} });
  assert.equal(env.primary.hidden, true);
  assert.equal(env.secondary.hidden, true);
  assert.equal(env.help.hidden, true);
});

test("injected provider inside Telegram still shows the open-in-wallet buttons", () => {
  const env = loadPage({ platform: "ios", ethereum: {} });
  assert.equal(env.primary.hidden, false);
  assert.equal(env.help.hidden, true);
});

test("primary wallet buttons open official https links through openLink in Telegram", () => {
  const env = loadPage({ platform: "ios", forbidOpen: true });
  env.clickPrimary("okx");
  env.clickPrimary("metamask");
  env.clickPrimary("trust");
  assert.deepEqual(env.assigned, []);
  assert.deepEqual(env.opened, [
    { url: "https://web3.okx.com/download?deeplink=" + encodeURIComponent("okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(env.full)), opts: { try_instant_view: false } },
    { url: "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=100", opts: { try_instant_view: false } },
    { url: "https://link.trustwallet.com/open_url?coin_id=60&url=" + encodeURIComponent(env.full), opts: { try_instant_view: false } },
  ]);
});

test("primary wallet buttons use location outside Telegram instead of a new tab", () => {
  const env = loadPage({ platform: "unknown", mobileWidth: true, forbidOpen: true });
  env.clickPrimary("okx");
  env.clickPrimary("metamask");
  env.clickPrimary("trust");
  assert.deepEqual(env.opened, []);
  assert.deepEqual(env.assigned, [
    "https://web3.okx.com/download?deeplink=" + encodeURIComponent("okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(env.full)),
    "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=100",
    "https://link.trustwallet.com/open_url?coin_id=60&url=" + encodeURIComponent(env.full),
  ]);
});

test("amount preset chips update live widget amount and carry into mobile wallet handoff", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="amount-presets"[\s\S]*data-amount-preset="5"[\s\S]*data-amount-preset="20"[\s\S]*data-amount-preset="100"/);

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const bar = env.document.createElement("div");
  bar.id = "amount-presets";
  bar.hidden = true;
  const b1 = env.document.createElement("button");
  const b2 = env.document.createElement("button");
  const b3 = env.document.createElement("button");
  bar.appendChild(b1);
  bar.appendChild(b2);
  bar.appendChild(b3);

  const widgetAmounts = [];
  env.window.__coineasySetAmount = (val) => widgetAmounts.push(val);
  env.window.__coineasyBoot = {
    config: { initialAssets: { from: BASE_USDC, to: { address: "0x1111111111111111111111111111111111111111", chainId: "8453" } } },
    amount: "5",
    startParam: "",
  };

  env.listeners.DOMContentLoaded();
  assert.equal(bar.hidden, false);
  assert.deepEqual([b1.textContent, b2.textContent, b3.textContent], ["$5", "$20", "$100"]);
  assert.equal(b1.getAttribute("aria-pressed"), "true");
  assert.equal(b2.getAttribute("aria-pressed"), "false");

  env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) => (sel === "[data-amount-preset]" ? b2 : null),
    },
  });
  assert.deepEqual(widgetAmounts, ["20"]);
  assert.equal(env.window.__coineasyBoot.amount, "20");
  assert.equal(b2.getAttribute("aria-pressed"), "true");

  env.clickPrimary("metamask");
  assert.deepEqual(env.opened, [
    { url: "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=20", opts: { try_instant_view: false } },
  ]);

  env.window.__coineasyBoot.config.initialAssets.from = BASE_ETH;
  env.listeners.DOMContentLoaded();
  assert.deepEqual([b1.textContent, b2.textContent, b3.textContent], ["0.01 ETH", "0.05 ETH", "0.1 ETH"]);
});

test("compact listing startapp payloads fit under 64 chars and round-trip EVM and Solana tokens", () => {
  // Include low control-range byte 0x11 and high byte 0xfe to test raw 20-byte base64url decoding.
  const evmAddr = "0x0011fe2233445566778899aabbccddeeff001122";
  const evmPayload = encodeListingStartApp("8453", "56", evmAddr, "5");
  assert.ok(evmPayload.length > 0 && evmPayload.length <= 64);
  assert.match(evmPayload, /^[A-Za-z0-9_-]{1,64}$/);
  assert.deepEqual(resolve("", evmPayload), {
    from: BASE_USDC,
    to: { address: evmAddr, chainId: "56" },
    amount: "5",
  });

  const antMint = "GpzTUBLEPTFL6S8L8rDY2ABXS9FaXq13cy8UtdYppump";
  const solPayload = encodeListingStartApp("8453", "solana-mainnet-beta", antMint, "5");
  assert.ok(solPayload.length > 0 && solPayload.length <= 64);
  assert.match(solPayload, /^[A-Za-z0-9_-]{1,64}$/);
  assert.deepEqual(resolve("", solPayload), {
    from: BASE_USDC,
    to: { address: antMint, chainId: "solana-mainnet-beta" },
    amount: "5",
  });
});

test("Solana swaps surface Phantom as the top primary wallet button and open Phantom universal link", () => {
  const env = loadPage({ platform: "ios", forbidOpen: true });
  const phantomBtn = env.document.createElement("button");
  phantomBtn.id = "wallet-primary-phantom";
  phantomBtn.hidden = true;
  const okxBtn = env.document.createElement("button");
  okxBtn.id = "wallet-primary-okx";
  okxBtn.className = "pill pill-primary";

  env.window.__coineasyBoot = {
    config: {
      initialAssets: {
        from: BASE_USDC,
        to: { address: "GpzTUBLEPTFL6S8L8rDY2ABXS9FaXq13cy8UtdYppump", chainId: "solana-mainnet-beta" },
      },
    },
    amount: "5",
    startParam: "",
  };
  env.listeners.DOMContentLoaded();
  assert.equal(phantomBtn.hidden, false);
  assert.equal(okxBtn.className, "pill pill-white");

  env.clickPrimary("phantom");
  assert.deepEqual(env.opened, [
    {
      url:
        "https://phantom.app/ul/browse/" +
        encodeURIComponent(env.full) +
        "?ref=" +
        encodeURIComponent("https://squid.coineasy.xyz"),
      opts: { try_instant_view: false },
    },
  ]);
});

test("wallet browser hint appears inside injected EVM or Solana wallet browsers", () => {
  const env = loadPage({ platform: "unknown", mobileWidth: true });
  const hint = env.document.createElement("p");
  hint.id = "wallet-browser-hint";
  hint.hidden = true;
  env.window.solana = { isPhantom: true };
  env.listeners.DOMContentLoaded();
  assert.equal(hint.hidden, false);
  assert.equal(env.primary.hidden, true);
  assert.equal(env.help.hidden, true);
});

test("Shadow DOM WalletConnect QR nodes pop the panel, confirm copy, and auto-close on connect", () => {
  const wcUri = "wc:99887766-5544-3322-1100-aabbccddeeff@2?relay-protocol=irn&symKey=11";
  const qrEl = {
    uri: wcUri,
    getAttribute: () => "",
  };
  const shadowRoot = {
    querySelectorAll: (sel) => (sel.includes("wui-qr-code") ? [qrEl] : []),
  };
  const modalHost = { shadowRoot };
  let observeTick = null;
  const env = loadPage({ forbidOpen: true });
  const origQueryAll = env.document.querySelectorAll;
  env.document.querySelectorAll = (sel) => {
    if (sel === "*") return [modalHost];
    return origQueryAll(sel);
  };
  env.window.MutationObserver = class {
    constructor(fn) { observeTick = fn; }
    observe() {}
  };
  const squidRoot = env.document.createElement("main");
  squidRoot.id = "squid-root";
  squidRoot.textContent = "Connect Wallet";

  // Trigger visibility/harvest via observer callback simulation:
  new Function("window", "document", readFileSync(new URL("./page.js", import.meta.url), "utf8"))(
    env.window,
    env.document
  );
  const panel = env.document.getElementById("coineasy-wc");
  assert.ok(panel);
  assert.equal(panel.hidden, false);
  assert.equal(env.document.getElementById("coineasy-wc-uri").value, wcUri);

  // Copy feedback
  const copyBtn = {
    textContent: "URI 복사",
    hasAttribute: (k) => k === "data-wc-copy",
    getAttribute: () => "",
  };
  env.listeners.click({
    preventDefault() {},
    target: { closest: (sel) => (sel.includes("data-wc-copy") ? copyBtn : null) },
  });
  assert.equal(copyBtn.textContent, "복사 완료 ✓");

  // Auto-close once connected wallet address renders inside #squid-root
  squidRoot.textContent = "0x8335...2913";
  if (observeTick) observeTick();
  assert.equal(panel.hidden, true);
});

test("Solana USDC source and compact s-source startapp round-trip Anthropic $ANT and tokenized stocks", () => {
  const antMint = "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe";
  const solUsdc = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  assert.deepEqual(
    resolve(`?fromChain=solana&fromToken=USDC&toChain=solana-mainnet-beta&toToken=${antMint}&amount=5`),
    {
      from: { address: solUsdc, chainId: "solana-mainnet-beta" },
      to: { address: antMint, chainId: "solana-mainnet-beta" },
      amount: "5",
    }
  );
  // Mixed-case mint is restored even if query passed lowercase
  assert.deepEqual(
    resolve(`?fromChain=solana&fromToken=${solUsdc.toLowerCase()}&toChain=solana&toToken=${antMint}&amount=5`),
    {
      from: { address: solUsdc, chainId: "solana-mainnet-beta" },
      to: { address: antMint, chainId: "solana-mainnet-beta" },
      amount: "5",
    }
  );
  const compact = encodeListingStartApp("solana-mainnet-beta", "solana-mainnet-beta", antMint, "5");
  assert.equal(compact, `ls-s-${antMint}-5`);
  assert.ok(compact.length <= 64);
  assert.deepEqual(resolve("", compact), {
    from: { address: solUsdc, chainId: "solana-mainnet-beta" },
    to: { address: antMint, chainId: "solana-mainnet-beta" },
    amount: "5",
  });
});

test("cross-chain Web3 route chips highlight active asset and navigate on tap with zero securities solicitation", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /data-asset-preset="base_arb"/);
  assert.match(html, /data-asset-preset="vvv"/);
  assert.match(html, /data-asset-preset="virtual"/);
  assert.match(html, /id="compliance-notice"/);
  for (const banned of ["토큰화 주식", "토큰화 증권", "추천 루트", "OpenAI", "SpaceX", "안트로픽", "엔비디아", "테슬라", "S&P500"]) {
    assert.equal(html.includes(banned), false, `index.html must not contain ${banned}`);
  }

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const bar = env.document.createElement("div");
  bar.id = "asset-presets";
  const vvvBtn = env.document.createElement("button");
  vvvBtn.setAttribute("data-asset-preset", "vvv");
  const virtBtn = env.document.createElement("button");
  virtBtn.setAttribute("data-asset-preset", "virtual");
  bar.appendChild(vvvBtn);
  bar.appendChild(virtBtn);
  const tipEl = env.document.createElement("p");
  tipEl.id = "asset-tip";
  const routeEl = env.document.createElement("p");
  routeEl.id = "asset-route";
  routeEl.hidden = true;
  const linksWrap = env.document.createElement("div");
  linksWrap.id = "asset-dyor-links";
  linksWrap.hidden = true;
  const expLink = env.document.createElement("a");
  expLink.id = "dyor-explorer";
  const chartLink = env.document.createElement("a");
  chartLink.id = "dyor-chart";
  const resLink = env.document.createElement("a");
  resLink.id = "dyor-research";

  env.window.__coineasyBoot = {
    config: {
      initialAssets: {
        from: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chainId: "8453" },
        to: { address: "0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf", chainId: "8453" },
      },
    },
    amount: "5",
    startParam: "",
  };
  env.listeners.DOMContentLoaded();
  assert.equal(vvvBtn.getAttribute("aria-pressed"), "true");
  assert.equal(virtBtn.getAttribute("aria-pressed"), "false");
  assert.equal(routeEl.hidden, false);
  assert.match(routeEl.textContent, /경로 예시: Base USDC → \$VVV/);
  assert.match(tipEl.textContent, /Venice AI/);
  assert.equal(linksWrap.hidden, false);
  assert.equal(expLink.href, "https://basescan.org/token/0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf");
  assert.equal(chartLink.href, "https://dexscreener.com/base/0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf");
  assert.equal(resLink.href, "https://www.coingecko.com/en/coins/venice-token");

  env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) => (sel === "[data-asset-preset]" ? virtBtn : null),
    },
  });
  assert.equal(env.assigned.length, 1);
  assert.match(env.assigned[0], /toToken=0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b/);
});

test("asset spotlight renders hyperlinked latest news and opens headlines via Telegram openLink", async () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="asset-news"/);
  assert.match(html, /id="asset-news-more"/);
  assert.match(html, /id="asset-news-list"/);

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const bar = env.document.createElement("div");
  bar.id = "asset-presets";
  const newsBox = env.document.createElement("div");
  newsBox.id = "asset-news";
  newsBox.hidden = true;
  const newsMore = env.document.createElement("a");
  newsMore.id = "asset-news-more";
  const newsList = env.document.createElement("ul");
  newsList.id = "asset-news-list";

  const fetchedUrls = [];
  env.window.fetch = async (url) => {
    fetchedUrls.push(url);
    return {
      ok: true,
      json: async () => ({
        moreUrl: "https://news.google.com/search?q=Venice+AI&hl=ko&gl=KR&ceid=KR:ko",
        items: [
          {
            title: "Venice AI 추론 네트워크 업데이트 소식",
            url: "https://news.google.com/rss/articles/CBMiTestArticle123",
            source: "연합뉴스",
            date: "11/30",
          },
        ],
      }),
    };
  };

  env.window.__coineasyBoot = {
    config: {
      initialAssets: {
        from: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chainId: "8453" },
        to: { address: "0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf", chainId: "8453" },
      },
    },
    amount: "5",
    startParam: "",
  };

  env.listeners.DOMContentLoaded();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(newsBox.hidden, false);
  assert.deepEqual(fetchedUrls, ["/api/news?asset=vvv"]);
  assert.equal(newsMore.href, "https://news.google.com/search?q=Venice+AI&hl=ko&gl=KR&ceid=KR:ko");
  assert.equal(newsList.children.length, 1);
  const linkNode = newsList.children[0].children[0];
  assert.equal(linkNode.href, "https://news.google.com/rss/articles/CBMiTestArticle123");
  assert.match(linkNode.textContent, /Venice AI 추론 네트워크 업데이트 소식/);

  env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) => (sel.includes("data-external") ? linkNode : null),
    },
  });
  assert.deepEqual(env.opened, [
    { url: "https://news.google.com/rss/articles/CBMiTestArticle123", opts: { try_instant_view: false } },
  ]);
});

test("OptionsCtrl URI hook pops fixed WalletConnect overlay and wallet connection hook updates connected banner", () => {
  const css = readFileSync(new URL("./page.css", import.meta.url), "utf8");
  assert.match(css, /\.card-wc\s*\{[\s\S]*position:\s*fixed[\s\S]*z-index:\s*2147483647/);

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const connectedBanner = env.document.createElement("p");
  connectedBanner.id = "wallet-connected-banner";
  connectedBanner.hidden = true;

  const wcUri = "wc:live11223344@2?relay-protocol=irn&symKey=abcdef";
  env.window.__coineasyOnWcUri(wcUri);
  const panel = env.document.getElementById("coineasy-wc");
  assert.ok(panel);
  assert.equal(panel.hidden, false);
  assert.equal(env.document.getElementById("coineasy-wc-uri").value, wcUri);

  env.window.__coineasyOnWalletConnected({
    evm: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    solana: "",
    address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  });
  assert.equal(panel.hidden, true);
  assert.equal(env.primary.hidden, true);
  assert.equal(connectedBanner.hidden, false);
  assert.match(connectedBanner.textContent, /0x8335…2913/);
});

test("news edge function sets Netlify-Vary query=asset|q consistently on every response", async () => {
  const mod = await import("./netlify/edge-functions/news.js");
  const handler = mod.default;
  const optResp = await handler(new Request("https://squidkorea.netlify.app/api/news", { method: "OPTIONS" }));
  assert.equal(optResp.status, 204);
  assert.equal(optResp.headers.get("netlify-vary"), "query=asset|q");

  const emptyResp = await handler(new Request("https://squidkorea.netlify.app/api/news"));
  assert.equal(emptyResp.status, 200);
  assert.equal(emptyResp.headers.get("netlify-vary"), "query=asset|q");

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    text: async () =>
      '<?xml version="1.0"?><rss><channel><item><title>VVV News - CoinDesk</title><link>https://news.google.com/rss/articles/CBMiVVV1</link><source>CoinDesk</source><pubDate>Mon, 30 Nov 2026 09:00:00 GMT</pubDate></item></channel></rss>',
  });
  try {
    const vvvResp = await handler(new Request("https://squidkorea.netlify.app/api/news?asset=vvv"));
    assert.equal(vvvResp.status, 200);
    assert.equal(vvvResp.headers.get("netlify-vary"), "query=asset|q");
    const vvvBody = await vvvResp.json();
    assert.equal(vvvBody.items[0].title, "VVV News");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("clicking WalletConnect in Squid list or #btn-open-wc opens direct wallet sheet without dead relayer spinner", () => {
  const wcTitle = { textContent: "WalletConnect", parentElement: null };
  const wcRow = {
    textContent: "WalletConnect",
    style: { display: "" },
    attrs: {},
    titleEl: wcTitle,
    querySelector: (sel) => (sel === ".tw-text-grey-300" ? wcTitle : null),
    setAttribute(k, v) { this.attrs[k] = v; },
    parentElement: null,
  };
  wcTitle.parentElement = wcRow;

  const env = loadPage({ platform: "unknown", mobileWidth: true, walletRows: [wcRow], withObserver: true });
  const ev = {
    prevented: false,
    stopped: false,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.stopped = true; },
    target: wcTitle,
  };
  env.listeners["click.capture"](ev);
  assert.equal(ev.prevented, true);
  assert.equal(ev.stopped, true);
  const panel = env.document.getElementById("coineasy-wc");
  assert.ok(panel);
  assert.equal(panel.hidden, false);
  assert.match(env.document.getElementById("coineasy-wc-uri").value, /autoconnect=1/);

  // Close works even when wcCurrentUri is empty
  env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) =>
        sel.includes("data-wc-close")
          ? { hasAttribute: (k) => k === "data-wc-close", getAttribute: () => "" }
          : null,
    },
  });
  assert.equal(panel.hidden, true);

  // Reopen via #btn-open-wc ([data-open-wc-sheet])
  env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) =>
        sel === "[data-open-wc-sheet]"
          ? { id: "btn-open-wc", hasAttribute: (k) => k === "data-open-wc-sheet" }
          : null,
    },
  });
  assert.equal(panel.hidden, false);
});

test("empty Solana Select your wallet list injects Phantom, OKX, and Solflare direct connect fallback", () => {
  const env = loadPage({ platform: "ios", forbidOpen: true, walletRows: [] });
  const parent = env.document.createElement("div");
  env.walletList.parentElement = parent;

  // Trigger observer / scanWalletList by loading page.js with empty walletList attached to parent
  let tick = null;
  env.window.MutationObserver = class {
    constructor(fn) { tick = fn; }
    observe() { this.fn = tick; tick(); }
  };
  new Function("window", "document", readFileSync(new URL("./page.js", import.meta.url), "utf8"))(
    env.window,
    env.document
  );
  assert.equal(parent.children.length, 1);
  assert.equal(parent.children[0].hidden, false);
  assert.match(parent.children[0].innerHTML, /Phantom 앱에서 바로 연결/);
  assert.match(parent.children[0].innerHTML, /OKX 지갑 앱에서 연결/);
  assert.match(parent.children[0].innerHTML, /Solflare 앱에서 연결/);
});

test("anonymous funnel edge function stores immutable zero-PII keys and aggregates conversion rates", async () => {
  const { createFunnelHandler } = await import("./netlify/edge-functions/funnel.js");
  const savedKeys = [];
  const fakeStore = {
    async set(key, value) {
      savedKeys.push({ key, value });
    },
    async list({ prefix }) {
      return {
        blobs: savedKeys
          .filter((entry) => entry.key.startsWith(prefix))
          .map((entry) => ({ key: entry.key, etag: "1" })),
      };
    },
  };
  const fixedNow = new Date("2026-12-01T15:00:00Z");
  const handler = createFunnelHandler({
    openStore: () => fakeStore,
    nowFn: () => fixedNow,
  });

  // Unallowed origin rejected with 403
  const crossOriginResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel", {
      method: "POST",
      headers: { origin: "https://evil.example.com" },
      body: JSON.stringify({ stage: "open" }),
    })
  );
  assert.equal(crossOriginResp.status, 403);

  // Invalid stage rejected
  const badResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel", {
      method: "POST",
      headers: { origin: "https://squidkorea.netlify.app" },
      body: JSON.stringify({ stage: "arbitrary_sql" }),
    })
  );
  assert.equal(badResp.status, 400);

  // Record 2 opens, 1 wallet_tap (with injected PII attempt that must be stripped), 1 wallet_connected
  const events = [
    { stage: "open", surface: "tg_miniapp", asset: "ant", chain: "solana" },
    { stage: "open", surface: "wallet_browser", asset: "ant", chain: "solana" },
    {
      stage: "wallet_tap",
      surface: "tg_miniapp",
      asset: "ant",
      wallet: "phantom",
      chain: "solana",
      address: "0x1234567890abcdef1234567890abcdef12345678",
      telegram_id: 99999999,
    },
    {
      stage: "wallet_connected",
      surface: "wallet_browser",
      asset: "0xdeadbeef1234567890",
      wallet: "phantom",
      chain: "solana",
    },
  ];

  for (const ev of events) {
    const res = await handler(
      new Request("https://squidkorea.netlify.app/api/funnel", {
        method: "POST",
        headers: { origin: "https://squidkorea.netlify.app" },
        body: JSON.stringify(ev),
      })
    );
    assert.equal(res.status, 202);
  }

  assert.equal(savedKeys.length, 4);
  for (const entry of savedKeys) {
    assert.equal(entry.key.includes("1234567890"), false);
    assert.equal(entry.key.includes("99999999"), false);
    assert.equal(entry.key.includes("deadbeef"), false);
  }

  const getResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel?days=7", {
      method: "GET",
    })
  );
  assert.equal(getResp.status, 200);
  const summary = await getResp.json();
  assert.equal(summary.ok, true);
  assert.equal(summary.totals.open, 2);
  assert.equal(summary.totals.wallet_tap, 1);
  assert.equal(summary.totals.wallet_connected, 1);
  assert.equal(summary.conversion.open_to_tap_pct, 50);
  assert.equal(summary.conversion.open_to_connected_pct, 50);
  assert.equal(summary.conversion.tap_to_connected_pct, 100);
  assert.equal(summary.by_wallet.phantom, 2);
  assert.equal(summary.by_asset.ant, 3);
  assert.equal(summary.by_surface.tg_miniapp.open, 1);
  assert.equal(summary.by_surface.wallet_browser.wallet_connected, 1);
});

test("page.js fires deduped anonymous funnel beacons (open -> wallet_tap -> wallet_connected) with zero wallet address leakage", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="swap-quest-tip"/);
  assert.match(html, /\+50 XP 보너스/);
  assert.match(html, /id="btn-bot-verify"/);
  assert.match(html, /https:\/\/t\.me\/Squid_quiz_bot\?start=verify/);
  assert.doesNotMatch(html, /\/swap tx/);

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const beacons = [];
  env.window.navigator = {
    sendBeacon(url, body) {
      beacons.push({ url, body: JSON.parse(body) });
      return true;
    },
  };
  env.window.phantom = { solana: { isPhantom: true } };
  env.window.__coineasyBoot = {
    config: {
      initialAssets: {
        from: { address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", chainId: "solana-mainnet-beta" },
        to: { address: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv", chainId: "solana-mainnet-beta" },
      },
    },
    amount: "5",
    startParam: "",
  };

  // Boot fires open once even if DOMContentLoaded fires multiple times
  env.listeners.DOMContentLoaded();
  env.listeners.DOMContentLoaded();
  assert.equal(beacons.length, 1);
  assert.equal(beacons[0].url, "/api/funnel");
  assert.deepEqual(beacons[0].body, {
    stage: "open",
    surface: "tg_miniapp",
    asset: "pengu",
    wallet: "none",
    chain: "solana",
  });

  // Tap Phantom direct button -> wallet_tap
  env.clickPrimary("phantom");
  assert.equal(beacons.length, 2);
  assert.equal(beacons[1].body.stage, "wallet_tap");
  assert.equal(beacons[1].body.wallet, "phantom");
  assert.equal(beacons[1].body.asset, "pengu");

  // Repeated WalletConnect URI hooks only emit wc_sheet once per session
  env.window.__coineasyOnWcUri("wc:test-session-1@2?relay-protocol=irn&symKey=abc");
  env.window.__coineasyOnWcUri("wc:test-session-1@2?relay-protocol=irn&symKey=abc");
  assert.equal(beacons.length, 3);
  assert.equal(beacons[2].body.stage, "wc_sheet");

  // Connect wallet -> wallet_connected once, never leaking address
  const secretWallet = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
  env.window.__coineasyOnWalletConnected({ address: secretWallet, solana: true });
  env.window.__coineasyOnWalletConnected({ address: secretWallet, solana: true });
  assert.equal(beacons.length, 4);
  assert.equal(beacons[3].body.stage, "wallet_connected");
  assert.equal(beacons[3].body.wallet, "phantom");
  assert.equal(beacons[3].body.chain, "solana");
  assert.equal(JSON.stringify(beacons).includes(secretWallet), false);

  // Tap one-click verify button -> uses openTelegramLink inside Mini App and records verify_tap
  const tgOpened = [];
  env.window.Telegram.WebApp.openTelegramLink = (u) => tgOpened.push(u);
  const verifyTarget = {
    href: "https://t.me/Squid_quiz_bot?start=verify",
    hasAttribute(k) {
      return k === "data-tg-bot" || k === "data-bot-action";
    },
    getAttribute(k) {
      if (k === "data-tg-bot") return "https://t.me/Squid_quiz_bot?start=verify";
      if (k === "data-bot-action") return "verify";
      return null;
    },
    closest(sel) {
      return sel === "[data-tg-bot]" ? this : null;
    },
  };
  let prevented = false;
  env.listeners.click({
    target: verifyTarget,
    preventDefault() {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.deepEqual(tgOpened, ["https://t.me/Squid_quiz_bot?start=verify"]);
  assert.equal(beacons.length, 5);
  assert.equal(beacons[4].body.stage, "verify_tap");
});

test("funnel edge function stores and resolves 12-hex Solana txref tokens without polluting stage totals", async () => {
  const { createFunnelHandler } = await import("./netlify/edge-functions/funnel.js");
  const kv = new Map();
  const fakeStore = {
    async set(key, value) {
      kv.set(key, value);
    },
    async get(key) {
      return kv.get(key) || null;
    },
    async list({ prefix }) {
      return {
        blobs: [...kv.keys()]
          .filter((key) => key.startsWith(prefix))
          .map((key) => ({ key, etag: "1" })),
      };
    },
  };
  let now = new Date("2026-12-09T12:00:00Z");
  const handler = createFunnelHandler({
    openStore: () => fakeStore,
    nowFn: () => now,
  });

  const solSig =
    "4hQuqxa2fB8wN9mK3pL7vR5tY2uJ6sD1fG8hJ4kL9zX3cV5bN7mQ2wE4rT6yU8ip1pA3sD5fG7hJ9kL2zX4cV6bN";

  // Reject malformed tx
  const badTxResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel", {
      method: "POST",
      headers: { origin: "https://squidkorea.netlify.app" },
      body: JSON.stringify({ action: "txref", tx: "not-a-valid-tx" }),
    })
  );
  assert.equal(badTxResp.status, 400);

  // Store valid Solana txref
  const createResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel", {
      method: "POST",
      headers: { origin: "https://squidkorea.netlify.app" },
      body: JSON.stringify({ action: "txref", tx: solSig }),
    })
  );
  assert.equal(createResp.status, 200);
  assert.equal(createResp.headers.get("netlify-vary"), "query=days|txref");
  const created = await createResp.json();
  assert.equal(created.ok, true);
  assert.match(created.ref, /^[0-9a-f]{12}$/);

  // Resolve valid txref
  const getResp = await handler(
    new Request(`https://squidkorea.netlify.app/api/funnel?txref=${created.ref}`, {
      method: "GET",
    })
  );
  assert.equal(getResp.status, 200);
  assert.equal(getResp.headers.get("cache-control"), "no-store");
  assert.equal(getResp.headers.get("netlify-vary"), "query=days|txref");
  const resolved = await getResp.json();
  assert.deepEqual(resolved, { ok: true, tx: solSig });

  // Funnel summary remains untouched (0 opens) and carries query=days|txref vary header
  const summaryResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel?days=7", { method: "GET" })
  );
  assert.equal(summaryResp.status, 200);
  assert.equal(summaryResp.headers.get("netlify-vary"), "query=days|txref");
  const summary = await summaryResp.json();
  assert.equal(summary.totals.open, 0);

  // Expire after 8 days -> 404
  now = new Date("2026-12-18T00:00:00Z");
  const expiredResp = await handler(
    new Request(`https://squidkorea.netlify.app/api/funnel?txref=${created.ref}`, {
      method: "GET",
    })
  );
  assert.equal(expiredResp.status, 404);
});

test("page.js passively captures EVM and Solana swap transactionIds and upgrades #btn-bot-verify to <=64-char deep links", async () => {
  const env = loadPage({ platform: "ios", forbidOpen: true });
  const verifyBtn = env.document.createElement("a");
  verifyBtn.id = "btn-bot-verify";
  verifyBtn.href = "https://t.me/Squid_quiz_bot?start=verify";
  verifyBtn.setAttribute("data-tg-bot", "https://t.me/Squid_quiz_bot?start=verify");
  verifyBtn.setAttribute("data-bot-action", "verify");

  const postedBodies = [];
  env.window.fetch = async (url, init) => {
    if (String(url).includes("/api/funnel") && init && init.method === "POST") {
      postedBodies.push(JSON.parse(init.body));
      return {
        ok: true,
        json: async () => ({ ok: true, ref: "a1b2c3d4e5f6" }),
      };
    }
    return { ok: true, json: async () => ({}) };
  };

  // 1) EVM /v2/status resource entry auto-upgrades #btn-bot-verify synchronously to vtxe_<43b64> (48 chars <= 64)
  const evmTx = "0x00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";
  env.emitResourceUrl(
    `https://v2.api.squidrouter.com/v2/status?transactionId=${evmTx}&fromChainId=8453&toChainId=42161`
  );
  assert.match(verifyBtn.textContent, /방금 한 스왑 감지됨/);
  const evmParam = new URL(verifyBtn.href).searchParams.get("start");
  assert.ok(evmParam && evmParam.startsWith("vtxe_"));
  assert.equal(evmParam.length, 48);
  assert.ok(evmParam.length <= 64);
  const decodedHex = "0x" + Buffer.from(evmParam.slice(5), "base64url").toString("hex");
  assert.equal(decodedHex, evmTx);

  // 2) Subsequent Solana /v2/status resource entry registers 12-hex txref and sets vtxs_<12hex> (17 chars <= 64)
  const solSig =
    "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d8wN9mK3pL7vR5tY2uJ6sD1fG8hJ4kL9zX3cV5bN7mQ2w";
  env.emitResourceUrl(
    `https://v2.api.squidrouter.com/v2/status?transactionId=${solSig}&fromChainId=solana-mainnet-beta&toChainId=8453`
  );
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(postedBodies.length, 1);
  assert.deepEqual(postedBodies[0], { action: "txref", tx: solSig });
  assert.equal(verifyBtn.href, "https://t.me/Squid_quiz_bot?start=vtxs_a1b2c3d4e5f6");
  assert.equal(verifyBtn.getAttribute("data-tg-bot"), "https://t.me/Squid_quiz_bot?start=vtxs_a1b2c3d4e5f6");
});

test("BNB Chain (56 / bnb / bsc) USDC and BNB prefill routes and compact le-n startapp resolve cleanly", () => {
  const bnbUsdcToVirtual = resolve(
    "?fromChain=bnb&fromToken=USDC&toChain=8453&toToken=0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b&amount=5"
  );
  assert.deepEqual(bnbUsdcToVirtual, {
    from: {
      address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
      chainId: "56",
    },
    to: {
      address: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b",
      chainId: "8453",
    },
    amount: "5",
  });

  const bnbNativeToBaseUsdc = resolve(
    "?fromChain=56&fromToken=BNB&toChain=Base&toToken=USDC&amount=0.05"
  );
  assert.deepEqual(bnbNativeToBaseUsdc, {
    from: {
      address: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      chainId: "56",
    },
    to: {
      address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      chainId: "8453",
    },
    amount: "0.05",
  });

  const compactToken = encodeListingStartApp(
    "56",
    "8453",
    "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b",
    "5"
  );
  assert.ok(compactToken.startsWith("le-n-8453-"));
  assert.ok(compactToken.length <= 64);
  assert.deepEqual(resolve("", compactToken), bnbUsdcToVirtual);
});

test("sticky top OKX and MetaMask deep links preserve startParam prefill, strip tgWebAppData, and show in mobile in-app browsers", () => {
  const css = readFileSync(new URL("./page.css", import.meta.url), "utf8");
  assert.match(css, /\.card-primary\s*\{[\s\S]*position:\s*sticky[\s\S]*z-index:\s*30/);

  // 1) Telegram Mini App with non-empty tgWebApp* search + amount preset override preserves startParam and strips tgWebAppData
  const env = loadPage({ platform: "ios", forbidOpen: true });
  const stepNote = env.document.createElement("p");
  stepNote.id = "wallet-step-note";
  const bar = env.document.createElement("div");
  bar.id = "amount-presets";
  bar.hidden = true;
  const b1 = env.document.createElement("button");
  const b2 = env.document.createElement("button");
  const b3 = env.document.createElement("button");
  bar.appendChild(b1);
  bar.appendChild(b2);
  bar.appendChild(b3);

  const compactBnbVirtual = encodeListingStartApp(
    "56",
    "8453",
    "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b",
    "5"
  );
  env.window.location.search =
    "?tgWebAppPlatform=ios&tgWebAppVersion=8.0&tgWebAppData=query_id%3Dsecret_user_token";
  env.window.__coineasyBoot = {
    config: {
      initialAssets: {
        from: { address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d", chainId: "56" },
        to: { address: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b", chainId: "8453" },
      },
    },
    amount: "5",
    startParam: compactBnbVirtual,
  };

  env.listeners.DOMContentLoaded();
  assert.equal(env.primary.hidden, false);
  assert.match(stepNote.textContent, /BNB Chain → Base \(\$5\).*OKX · MetaMask/);

  // User taps $20 chip, then taps OKX and MetaMask
  env.listeners.click({
    preventDefault() {},
    target: { closest: (sel) => (sel === "[data-amount-preset]" ? b2 : null) },
  });
  assert.match(stepNote.textContent, /BNB Chain → Base \(\$20\)/);

  env.clickPrimary("okx");
  env.clickPrimary("metamask");
  assert.equal(env.opened.length, 2);
  const okxOpened = env.opened[0].url;
  const mmOpened = env.opened[1].url;
  assert.equal(okxOpened.includes("secret_user_token"), false);
  assert.equal(mmOpened.includes("secret_user_token"), false);
  const mmInnerUrl = "https://" + mmOpened.replace(/^https:\/\/metamask\.app\.link\/dapp\//, "");
  const mmSearch = new URL(mmInnerUrl).search;
  assert.deepEqual(resolve(mmSearch, ""), {
    from: { address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d", chainId: "56" },
    to: { address: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b", chainId: "8453" },
    amount: "20",
  });

  // 2) Non-wallet mobile in-app WebView (e.g. KAKAOTALK / Android / iPhone) shows top OKX/MetaMask bar even without narrow matchMedia
  const inAppEnv = loadPage({ platform: "unknown", mobileWidth: false });
  inAppEnv.window.navigator = {
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 KAKAOTALK/10.8.0",
  };
  inAppEnv.listeners.DOMContentLoaded();
  assert.equal(inAppEnv.primary.hidden, false);
  assert.equal(inAppEnv.help.hidden, true);
});

test("?asset=<preset> shortcuts resolve allowlisted Web3 routes and reject non-allowlisted or equity presets", () => {
  assert.deepEqual(resolve("?asset=base_arb"), {
    from: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chainId: "8453" },
    to: { address: "0xaf88d065e77c8cc2239327c5edb3a432268e5831", chainId: "42161" },
    amount: "2",
  });
  assert.deepEqual(resolve("?asset=bnb_base&amount=10"), {
    from: { address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d", chainId: "56" },
    to: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chainId: "8453" },
    amount: "10",
  });
  assert.deepEqual(resolve("?asset=vvv"), {
    from: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chainId: "8453" },
    to: { address: "0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf", chainId: "8453" },
    amount: "5",
  });
  // Unknown or removed securities presets return null
  assert.equal(resolve("?asset=not_real"), null);
  assert.equal(resolve("?asset=nvdax"), null);
  assert.equal(resolve("?asset=openai"), null);
  assert.equal(resolve("?fromChain=Base&asset=vvv"), null);
});

test("Squid transaction store callback (__coineasyOnSwapTx) passively captures same-chain EVM swap txHash without tampering window.ethereum", async () => {
  const sentTx = "0xabcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
  const nativeReq = async () => [];
  const fakeEthereum = { isMetaMask: true, request: nativeReq };
  const env = loadPage({ platform: "unknown", ethereum: fakeEthereum, forbidOpen: true });
  assert.equal(fakeEthereum.request, nativeReq, "window.ethereum.request must never be monkey-patched");

  const verifyBtn = env.document.createElement("a");
  verifyBtn.id = "btn-bot-verify";
  verifyBtn.href = "https://t.me/Squid_quiz_bot?start=verify";
  verifyBtn.setAttribute("data-tg-bot", "https://t.me/Squid_quiz_bot?start=verify");
  verifyBtn.setAttribute("data-bot-action", "verify");

  env.window.__coineasyOnSwapTx(sentTx, true);

  const startParam = new URL(verifyBtn.href).searchParams.get("start");
  assert.ok(startParam && startParam.startsWith("vtxe_"));
  const decoded = "0x" + Buffer.from(startParam.slice(5), "base64url").toString("hex");
  assert.equal(decoded, sentTx);
  assert.match(verifyBtn.textContent, /방금 한 스왑 감지됨/);
});

test("non-Telegram mobile WebViews intercept Squid modal wallet rows directly into wallet app universal links and hide Browser Extension", () => {
  const extTitle = { textContent: "Browser Extension", parentElement: null };
  const extRow = {
    textContent: "Browser Extension",
    style: { display: "" },
    attrs: {},
    querySelector: (sel) => (sel === ".tw-text-grey-300" ? extTitle : null),
    setAttribute(k, v) { this.attrs[k] = v; },
    parentElement: null,
  };
  extTitle.parentElement = extRow;

  const okxTitle = { textContent: "OKX Wallet", parentElement: null };
  const okxRow = {
    textContent: "OKX Wallet",
    style: { display: "" },
    attrs: {},
    titleEl: okxTitle,
    querySelector: (sel) => (sel === ".tw-text-grey-300" ? okxTitle : null),
    setAttribute(k, v) { this.attrs[k] = v; },
    parentElement: null,
  };
  okxTitle.parentElement = okxRow;

  const env = loadPage({
    platform: "unknown",
    mobileWidth: true,
    forbidOpen: true,
    walletRows: [extRow, okxRow],
    withObserver: true,
  });
  assert.equal(extRow.style.display, "none");
  assert.equal(extRow.attrs["data-coineasy-hidden"], "1");

  const ev = {
    prevented: false,
    stopped: false,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.stopped = true; },
    target: okxTitle,
  };
  env.listeners["click.capture"](ev);
  assert.equal(ev.prevented, true);
  assert.equal(ev.stopped, true);
  assert.equal(env.assigned.length, 1);
  assert.match(env.assigned[0], /^https:\/\/web3\.okx\.com\/download\?deeplink=/);
});

test("squid.inc early-access passport tracks squid_inc_click and funnel edge accepts learn.coineasy.xyz origin", async () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="squid-app-passport"/);
  assert.match(html, /data-squid-inc="miniapp"/);
  assert.match(html, /https:\/\/t\.me\/Squid_quiz_bot\?start=squid_inc_pioneer/);

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const beacons = [];
  env.window.navigator = {
    sendBeacon(url, body) {
      beacons.push({ url, body: JSON.parse(body) });
      return true;
    },
  };
  const incTarget = {
    href: "https://www.squid.inc/",
    hasAttribute: (k) => k === "data-squid-inc",
    getAttribute: (k) => (k === "data-squid-inc" ? "miniapp" : null),
    closest: (sel) => (sel === "[data-squid-inc]" ? incTarget : null),
  };
  let prevented = false;
  env.listeners.click({
    target: incTarget,
    preventDefault() { prevented = true; },
  });
  assert.equal(prevented, true);
  assert.equal(beacons.length, 1);
  assert.equal(beacons[0].body.stage, "squid_inc_click");
  assert.deepEqual(env.opened, [{ url: "https://www.squid.inc/", opts: { try_instant_view: false } }]);

  const { createFunnelHandler } = await import("./netlify/edge-functions/funnel.js");
  const savedKeys = [];
  const handler = createFunnelHandler({
    openStore: () => ({
      async set(key, value) { savedKeys.push({ key, value }); },
      async list({ prefix }) {
        return {
          blobs: savedKeys.filter((e) => e.key.startsWith(prefix)).map((e) => ({ key: e.key, etag: "1" })),
        };
      },
    }),
    nowFn: () => new Date("2026-12-16T11:00:00Z"),
  });

  await handler(
    new Request("https://squidkorea.netlify.app/api/funnel", {
      method: "POST",
      headers: { origin: "https://squidkorea.netlify.app" },
      body: JSON.stringify({ stage: "open", surface: "mobile_web", asset: "base_arb", chain: "base" }),
    })
  );
  const crossResp = await handler(
    new Request("https://squidkorea.netlify.app/api/funnel", {
      method: "POST",
      headers: { origin: "https://learn.coineasy.xyz" },
      body: JSON.stringify({ stage: "squid_inc_click", surface: "mobile_web", asset: "pioneer", chain: "base" }),
    })
  );
  assert.equal(crossResp.status, 202);

  const summaryResp = await handler(new Request("https://squidkorea.netlify.app/api/funnel?days=1"));
  const summary = await summaryResp.json();
  assert.equal(summary.totals.open, 1);
  assert.equal(summary.totals.squid_inc_click, 1);
  assert.equal(summary.conversion.open_to_squid_inc_pct, 100);
});

test("post-swap floating modal auto-opens with pre-attached vtxe_ deep link and CEX $0 wallet guide renders cleanly", async () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="post-swap-modal"/);
  assert.match(html, /id="cex-funding-guide"/);
  assert.match(html, /업비트·빗썸/);

  const sentTx = "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef";
  const env = loadPage({ platform: "unknown", forbidOpen: true });
  const modal = env.document.createElement("div");
  modal.id = "post-swap-modal";
  modal.hidden = true;
  const modalVerify = env.document.createElement("a");
  modalVerify.id = "btn-modal-verify";
  modalVerify.href = "https://t.me/Squid_quiz_bot?start=verify";

  env.window.__coineasyOnSwapTx(sentTx, true);

  assert.equal(modal.hidden, false);
  assert.match(modalVerify.href, /^https:\/\/t\.me\/Squid_quiz_bot\?start=vtxe_/);
});

test("Blockaid & MetaMask trust: legacy squidkorea.netlify.app redirects/upgrades to squid.coineasy.xyz, mount-entry never calls eth_requestAccounts, and topbar squid.inc pill renders", async () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const entry = readFileSync(new URL("./mount-entry.js", import.meta.url), "utf8");
  const page = readFileSync(new URL("./page.js", import.meta.url), "utf8");
  assert.match(html, /id="btn-topbar-pioneer"/);
  assert.match(html, /data-squid-inc="topbar"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/squid\.coineasy\.xyz\/">/);

  assert.equal(entry.includes("eth_requestAccounts"), false, "must never call eth_requestAccounts on boot");
  assert.equal(page.includes("wrapProviderTxCapture"), false, "must never monkey-patch window.ethereum.request");
  assert.equal(page.includes("XMLHttpRequest.prototype.open"), false, "must never monkey-patch XHR");

  // 1) Outside Telegram on legacy squidkorea.netlify.app -> immediately redirects to squid.coineasy.xyz
  const envWeb = loadPage({ platform: null, origin: "https://squidkorea.netlify.app" });
  assert.deepEqual(envWeb.replaced, ["https://squid.coineasy.xyz/?fromChain=8453&amount=100"]);

  // 2) Inside Telegram on legacy squidkorea.netlify.app -> wallet handoff upgrades to squid.coineasy.xyz
  const envTg = loadPage({ platform: "ios", origin: "https://squidkorea.netlify.app", forbidOpen: true });
  envTg.clickPrimary("metamask");
  assert.deepEqual(envTg.opened, [
    {
      url: "https://metamask.app.link/dapp/squid.coineasy.xyz/?fromChain=8453&amount=100",
      opts: { try_instant_view: false },
    },
  ]);
});

test("blank-open swap page spoon-feeds 1-tap sample starter bar above widget and hides it once prefilled", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="sample-presets"/);
  assert.match(html, /data-asset-preset="base_arb"[^>]*>⚡ 1\. \$2 첫스왑 샘플 자동 채우기/);
  assert.match(html, /<details class="card-acc" open>/);

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const sampleBar = env.document.createElement("div");
  sampleBar.id = "sample-presets";
  sampleBar.hidden = true;
  const amountBar = env.document.createElement("div");
  amountBar.id = "amount-presets";
  amountBar.hidden = false;
  const sampleBtn = env.document.createElement("button");
  sampleBtn.setAttribute("data-asset-preset", "base_arb");
  sampleBar.appendChild(sampleBtn);

  // 1) Direct root open with no prefill -> sample starter bar is visible, amount bar is hidden
  env.window.__coineasyBoot = { config: {}, amount: "", startParam: "" };
  env.listeners.DOMContentLoaded();
  assert.equal(sampleBar.hidden, false);
  assert.equal(amountBar.hidden, true);

  // 2) Tapping the $2 first-swap sample button immediately navigates to the prefilled $2 Base -> Arb route
  env.listeners.click({
    preventDefault() {},
    target: {
      closest: (sel) => (sel === "[data-asset-preset]" ? sampleBtn : null),
    },
  });
  assert.equal(env.assigned.length, 1);
  assert.match(env.assigned[0], /fromChain=8453.*fromToken=USDC.*toChain=42161.*amount=2/);

  // 3) Once prefilled, sample starter bar hides and amount bar appears
  env.window.__coineasyBoot = {
    config: { initialAssets: { from: BASE_USDC, to: ARB_USDC } },
    amount: "2",
    startParam: "",
  };
  env.listeners.DOMContentLoaded();
  assert.equal(sampleBar.hidden, true);
  assert.equal(amountBar.hidden, false);
});

test("bnb_gas ($2.5 BNB -> Base ETH) sample shortcut resolves cleanly and live connected-wallet matcher recommends BNB gas rescue when Base ETH is 0", async () => {
  const bnbGas = resolve("?asset=bnb_gas");
  assert.deepEqual(bnbGas, {
    from: { address: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", chainId: "56" },
    to: { address: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", chainId: "8453" },
    amount: "0.004",
  });

  const env = loadPage({ platform: "ios", forbidOpen: true });
  const connectedBanner = env.document.createElement("p");
  connectedBanner.id = "wallet-connected-banner";
  connectedBanner.hidden = true;
  const amountBar = env.document.createElement("div");
  amountBar.id = "amount-presets";
  const c1 = env.document.createElement("button");
  amountBar.appendChild(c1);

  // Native BNB amount chip renders BNB units instead of ETH
  env.window.__coineasyBoot = {
    config: { initialAssets: { from: bnbGas.from, to: bnbGas.to } },
    amount: "0.004",
    startParam: "",
  };
  env.listeners.DOMContentLoaded();
  assert.equal(c1.textContent, "0.004 BNB (~$2.6)");

  // Switch boot to Base -> Arb ($2 USDC) where user actually has 0 Base ETH + $32 Base USDC + 0.05 BNB ($32.5)
  env.window.__coineasyBoot = {
    config: { initialAssets: { from: BASE_USDC, to: ARB_USDC } },
    amount: "2",
    startParam: "",
  };
  env.window.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (String(url).includes("base-rpc") && body.method === "eth_getBalance") {
      return { ok: true, json: async () => ({ result: "0x0" }) }; // 0 Base ETH!
    }
    if (String(url).includes("base-rpc") && body.method === "eth_call") {
      return { ok: true, json: async () => ({ result: "0x" + (32_000_000).toString(16) }) }; // $32 Base USDC
    }
    if (String(url).includes("bsc-rpc") && body.method === "eth_getBalance") {
      return { ok: true, json: async () => ({ result: "0x" + BigInt("50000000000000000").toString(16) }) }; // 0.05 BNB (~$32.5)
    }
    return { ok: true, json: async () => ({ result: "0x0" }) };
  };

  env.window.__coineasyOnWalletConnected({
    evm: "0xc9df1a13000000000000000000000000000052ed",
    solana: "",
    address: "0xc9df1a13000000000000000000000000000052ed",
  });
  await new Promise((r) => setTimeout(r, 15));

  assert.equal(connectedBanner.hidden, false);
  assert.match(connectedBanner.innerHTML, /Base 가스비\(ETH\)가 0원이고 BNB가 감지됐어요/);
  assert.match(connectedBanner.innerHTML, /data-asset-preset="bnb_gas"/);
});

test("legacy squidkorea.netlify.app host 301-redirects to canonical domain server-side, keeping /api/* on host", () => {
  const rules = readFileSync(new URL("./_redirects", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split(/\s+/));
  const apiIdx = rules.findIndex(([from]) => from === "https://squidkorea.netlify.app/api/*");
  const allIdx = rules.findIndex(([from]) => from === "https://squidkorea.netlify.app/*");
  assert.ok(apiIdx >= 0, "api pass-through rule missing");
  assert.ok(allIdx >= 0, "legacy host 301 rule missing");
  assert.ok(apiIdx < allIdx, "api rule must come before the catch-all (first match wins)");
  assert.deepEqual(rules[apiIdx].slice(1), ["/api/:splat", "200"]);
  assert.deepEqual(rules[allIdx].slice(1), ["https://squid.coineasy.xyz/:splat", "301!"]);
  // never redirect branch/preview deploys or the canonical host itself
  for (const [from] of rules) {
    assert.ok(!from.includes("--squidkorea"), "preview deploys must not be redirected");
    assert.ok(!from.includes("squid.coineasy.xyz"), "canonical host must not be a redirect source");
  }
});
