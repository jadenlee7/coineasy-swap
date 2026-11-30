(function () {
  // Telegram Mini App chrome: black header, no swipe-to-close while scrolling
  // the swap card, and external links opened the Telegram way.
  var FALLBACK_MS = 1500;
  var HIDE_WALLET_NAMES = {
    metamask: true,
    "coinbase wallet": true,
    coinbase: true,
    "browser extension": true,
    "mobile wallet": true
  };
  var INTERCEPT_TO = {
    metamask: "metamask",
    "okx wallet": "okx",
    okx: "okx",
    "trust wallet": "trust",
    trust: "trust",
    phantom: "phantom"
  };

  function webApp() {
    return window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  }
  function inTelegram() {
    var tg = webApp();
    return !!(tg && tg.platform && tg.platform !== "unknown");
  }
  function getTg() {
    return inTelegram() ? webApp() : null;
  }

  function hasInjectedWallet() {
    return !!(window.ethereum || (window.phantom && window.phantom.solana) || window.solana || window.okxwallet);
  }

  function inWalletBrowser() {
    return !!(hasInjectedWallet() && !inTelegram());
  }

  function isSolanaSwap() {
    var boot = window.__coineasyBoot;
    var init = boot && boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
    if (!init) return false;
    var f = init.from && init.from.chainId ? String(init.from.chainId) : "";
    var t = init.to && init.to.chainId ? String(init.to.chainId) : "";
    return f === "solana-mainnet-beta" || t === "solana-mainnet-beta";
  }

  function isMobileUi() {
    var tg = getTg();
    if (tg) {
      var platform = String(tg.platform || "").toLowerCase();
      if (platform === "ios" || platform === "android") return true;
      if (
        platform === "tdesktop" ||
        platform === "macos" ||
        platform === "linux" ||
        platform === "web" ||
        platform === "weba"
      ) {
        return false;
      }
    }
    try {
      return !!(window.matchMedia && window.matchMedia("(max-width: 640px)").matches);
    } catch (e) {
      return false;
    }
  }

  function applyWalletLayout() {
    var inWallet = inWalletBrowser();
    var mobile = isMobileUi();
    var sol = isSolanaSwap();
    var primary = document.getElementById("wallet-primary");
    var secondary = document.getElementById("wallet-wc-secondary");
    var help = document.getElementById("wallet-help");
    var hint = document.getElementById("wallet-browser-hint");
    var primaryPhantom = document.getElementById("wallet-primary-phantom");
    var primaryOkx = document.getElementById("wallet-primary-okx");
    var helpPhantom = document.getElementById("wallet-help-phantom");
    if (primary) primary.hidden = inWallet || !mobile;
    if (secondary) secondary.hidden = inWallet || !mobile;
    if (help) help.hidden = inWallet || mobile;
    if (hint) hint.hidden = !inWallet;
    if (primaryPhantom) primaryPhantom.hidden = !sol;
    if (helpPhantom) helpPhantom.hidden = !sol;
    if (primaryOkx) primaryOkx.className = sol ? "pill pill-white" : "pill pill-primary";
  }

  var tgAtBoot = getTg();
  if (tgAtBoot) {
    try { if (tgAtBoot.setHeaderColor) tgAtBoot.setHeaderColor("#000000"); } catch (e) {}
    try { if (tgAtBoot.setBackgroundColor) tgAtBoot.setBackgroundColor("#000000"); } catch (e) {}
    try { if (tgAtBoot.disableVerticalSwipes) tgAtBoot.disableVerticalSwipes(); } catch (e) {}
  }

  var ETH_ADDRESSES = {
    "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee": true,
    "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619": true
  };
  var amountOverride = "";

  function withAmountInSearch(search, amount) {
    var params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    params.delete("fromAmount");
    params.delete("from_amount");
    params.set("amount", amount);
    return "?" + params.toString();
  }

  function swapUrl() {
    var loc = window.location;
    var search = loc.search || "";
    var boot = window.__coineasyBoot;
    if (!search && boot && boot.startParam) {
      search = "?tgWebAppStartParam=" + encodeURIComponent(boot.startParam);
    }
    if (amountOverride) {
      search = withAmountInSearch(search, amountOverride);
    }
    return loc.origin + loc.pathname + search;
  }

  function syncAmountPresets() {
    var bar = document.getElementById("amount-presets");
    if (!bar) return;
    var boot = window.__coineasyBoot;
    var fromAsset = boot && boot.config && boot.config.initialAssets && boot.config.initialAssets.from
      ? boot.config.initialAssets.from
      : null;
    if (!fromAsset) {
      bar.hidden = true;
      return;
    }
    var isEth = !!(fromAsset.address && ETH_ADDRESSES[String(fromAsset.address).toLowerCase()]);
    var specs = isEth
      ? [["0.01", "0.01 ETH"], ["0.05", "0.05 ETH"], ["0.1", "0.1 ETH"]]
      : [["5", "$5"], ["20", "$20"], ["100", "$100"]];
    var current = String(amountOverride || (boot && boot.amount) || "");
    var buttons = bar.children || [];
    for (var i = 0; i < buttons.length && i < specs.length; i++) {
      var btn = buttons[i];
      if (btn.setAttribute) {
        btn.setAttribute("data-amount-preset", specs[i][0]);
        btn.setAttribute("aria-pressed", current === specs[i][0] ? "true" : "false");
      }
      btn.textContent = specs[i][1];
    }
    bar.hidden = false;
  }

  function applyAmountPreset(raw) {
    var clean = String(raw || "").trim();
    if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,18})?$/.test(clean) || !/[1-9]/.test(clean)) return;
    amountOverride = clean;
    if (window.__coineasyBoot) {
      window.__coineasyBoot.amount = clean;
    }
    if (typeof window.__coineasySetAmount === "function") {
      try { window.__coineasySetAmount(clean); } catch (e) {}
    }
    try {
      if (window.history && typeof window.history.replaceState === "function" && window.location) {
        var nextSearch = withAmountInSearch(window.location.search || "", clean);
        window.history.replaceState(null, "", (window.location.pathname || "/") + nextSearch);
      }
    } catch (e2) {}
    syncAmountPresets();
  }

  var ASSET_PRESETS = {
    ant: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe",
      tip: "안트로픽($ANT, Sunrise 지원): 솔라나 USDC → $ANT로 스왑해요. 모바일은 Phantom 앱에서 열기를 누르면 서명까지 한 번에 끝나요."
    },
    nvdax: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
      tip: "엔비디아($NVDAx): 별도 증권 계좌 없이 솔라나 USDC로 바로 스왑해 내 지갑에 보관할 수 있어요."
    },
    tslax: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
      tip: "테슬라($TSLAx): 솔라나 USDC로 바로 스왑해요. 다른 체인 USDC가 있다면 먼저 솔라나 USDC로 바꾼 뒤 진행해 주세요."
    },
    openai: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "PreweJYECqtQwBtpxHL171nL2K6umo692gTm7Q3rpgF",
      tip: "OpenAI($OPENAI PreStocks): 솔라나 USDC → $OPENAI 경로가 채워졌어요. Phantom 지갑 연결 후 바로 스왑할 수 있어요."
    },
    spcxc: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0xb2000000000000000000007b9fcbd005511acbd5",
      tip: "SpaceX($SPCXc): Base 체인 USDC로 바로 스왑할 수 있는 토큰화 주식이에요. OKX·MetaMask에서 바로 서명해 보세요."
    },
    virtual: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b",
      tip: "$VIRTUAL: Base 생태계 대표 AI 에이전트 토큰이에요. Base USDC에서 바로 스왑할 수 있어요."
    },
    zora: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0x1111111111166b7fe7bd91427724b487980afc69",
      tip: "$ZORA: Base 크리에이터 네트워크 토큰이에요. 상단 $5·$20·$100 버튼으로 수량을 빠르게 바꿀 수 있어요."
    }
  };

  var DEFAULT_ASSET_TIP = "팁: 안트로픽($ANT)·엔비디아·테슬라·OpenAI는 솔라나 USDC + Phantom 앱에서 열기로 서명하면 가장 빨라요. 다른 체인 USDC는 먼저 솔라나 USDC로 스왑해 주세요.";

  function syncAssetPresets() {
    var bar = document.getElementById("asset-presets");
    var tipEl = document.getElementById("asset-tip");
    if (!bar) return;
    var boot = window.__coineasyBoot;
    var toAsset = boot && boot.config && boot.config.initialAssets && boot.config.initialAssets.to
      ? boot.config.initialAssets.to
      : null;
    var toAddr = toAsset && toAsset.address ? String(toAsset.address) : "";
    var activeKey = "";
    for (var k in ASSET_PRESETS) {
      if (Object.prototype.hasOwnProperty.call(ASSET_PRESETS, k)) {
        if (ASSET_PRESETS[k].toToken.toLowerCase() === toAddr.toLowerCase()) {
          activeKey = k;
          break;
        }
      }
    }
    var buttons = bar.children || [];
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var key = btn.getAttribute ? btn.getAttribute("data-asset-preset") : "";
      if (btn.setAttribute) {
        btn.setAttribute("aria-pressed", key && key === activeKey ? "true" : "false");
      }
    }
    if (tipEl) {
      tipEl.textContent = activeKey && ASSET_PRESETS[activeKey]
        ? ASSET_PRESETS[activeKey].tip
        : DEFAULT_ASSET_TIP;
    }
  }

  function applyAssetPreset(key) {
    var cleanKey = String(key || "").trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(ASSET_PRESETS, cleanKey)) return;
    var spec = ASSET_PRESETS[cleanKey];
    var boot = window.__coineasyBoot;
    var amt = String(amountOverride || (boot && boot.amount) || "5");
    if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,18})?$/.test(amt) || amt === "0.01" || amt === "0.05" || amt === "0.1") {
      amt = "5";
    }
    var params = new URLSearchParams();
    params.set("fromChain", spec.fromChain);
    params.set("fromToken", "USDC");
    params.set("toChain", spec.toChain);
    params.set("toToken", spec.toToken);
    params.set("amount", amt);
    var nextUrl = (window.location.origin || "") + (window.location.pathname || "/") + "?" + params.toString();
    try {
      window.location.assign(nextUrl);
    } catch (e) {}
  }

  function pathOnly(u) {
    return u.replace(/^https?:\/\//, "");
  }

  function nativeLinks(u) {
    var ref = encodeURIComponent((window.location && window.location.origin) || "https://squidkorea.netlify.app");
    return {
      metamask: "metamask://dapp/" + pathOnly(u),
      trust: "trust://open_url?coin_id=60&url=" + encodeURIComponent(u),
      okx: "okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(u),
      phantom: "phantom://browse/" + encodeURIComponent(u) + "?ref=" + ref
    };
  }

  function httpsLinks(u) {
    var ref = encodeURIComponent((window.location && window.location.origin) || "https://squidkorea.netlify.app");
    return {
      metamask: "https://metamask.app.link/dapp/" + pathOnly(u),
      trust: "https://link.trustwallet.com/open_url?coin_id=60&url=" + encodeURIComponent(u),
      okx: "https://web3.okx.com/download?deeplink=" + encodeURIComponent("okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(u)),
      phantom: "https://phantom.app/ul/browse/" + encodeURIComponent(u) + "?ref=" + ref,
      browser: u
    };
  }

  function openHttps(url) {
    var tg = getTg();
    if (tg && tg.openLink) {
      try {
        tg.openLink(url, { try_instant_view: false });
        return;
      } catch (e) {
        try { tg.openLink(url); return; } catch (e2) {}
      }
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function navigateNative(url) {
    try {
      if (window.location && typeof window.location.assign === "function") {
        window.location.assign(url);
        return;
      }
    } catch (e) {}
    try { window.location.href = url; } catch (e2) {}
  }

  function openNativeThenHttps(nativeUrl, httpsUrl) {
    var handedOff = false;
    function mark() { handedOff = true; }
    try { window.addEventListener("pagehide", mark); } catch (e) {}
    try { window.addEventListener("blur", mark); } catch (e) {}
    try {
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) mark();
      });
    } catch (e) {}
    navigateNative(nativeUrl);
    window.setTimeout(function () {
      if (handedOff) return;
      if (typeof document.hidden === "boolean" && document.hidden) return;
      openHttps(httpsUrl);
    }, FALLBACK_MS);
  }

  function openWallet(kind) {
    var u = swapUrl();
    var https = httpsLinks(u);
    if (kind === "browser") {
      openHttps(u);
      return;
    }
    var natives = nativeLinks(u);
    if (inTelegram() && natives[kind] && https[kind]) {
      openNativeThenHttps(natives[kind], https[kind]);
      return;
    }
    if (https[kind]) openHttps(https[kind]);
  }

  function openInWalletBrowser(kind) {
    var https = httpsLinks(swapUrl());
    var url = https[kind];
    if (!url) return;
    var tg = getTg();
    if (tg && tg.openLink) {
      try {
        tg.openLink(url, { try_instant_view: false });
        return;
      } catch (e) {
        try { tg.openLink(url); return; } catch (e2) {}
      }
    }
    try { window.location.assign(url); } catch (e3) {
      window.location.href = url;
    }
  }

  function extractWcUri(url) {
    if (url == null || url === "") return "";
    var s = String(url);
    if (/^wc:/i.test(s)) return s;
    var found = "";
    try {
      var parsed = new URL(s, "https://dummy.invalid");
      var keys = ["uri", "wc", "deeplink"];
      for (var i = 0; i < keys.length; i++) {
        var raw = parsed.searchParams.get(keys[i]) || "";
        if (!raw) continue;
        var inner = extractWcUri(raw);
        if (inner) { found = inner; break; }
        try {
          var decoded = decodeURIComponent(raw);
          inner = extractWcUri(decoded);
          if (inner) { found = inner; break; }
        } catch (e) {}
      }
    } catch (e2) {}
    if (found) return found;
    var match = s.match(/wc:[^\s"'<>]+/i);
    if (!match) return "";
    try { return decodeURIComponent(match[0]); } catch (e3) { return match[0]; }
  }

  function wcUniversalLinks(wcUri) {
    var enc = encodeURIComponent(wcUri);
    return {
      metamask: "https://metamask.app.link/wc?uri=" + enc,
      trust: "https://link.trustwallet.com/wc?uri=" + enc,
      okx: "https://www.okx.com/download?deeplink=" + encodeURIComponent("okx://main/wc?uri=" + enc)
    };
  }

  var wcPanel = null;
  var wcCurrentUri = "";
  var wcDismissedUri = "";

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        var done = navigator.clipboard.writeText(text);
        if (done && typeof done.then === "function") return done.catch(function () { copyTextFallback(text); });
        return;
      } catch (e) {}
    }
    copyTextFallback(text);
  }

  function copyTextFallback(text) {
    var input = document.getElementById("coineasy-wc-uri");
    if (!input) return;
    try {
      input.removeAttribute("disabled");
      input.removeAttribute("readonly");
      input.value = text;
      input.focus();
      input.select();
      if (document.execCommand) document.execCommand("copy");
    } catch (e) {}
    try { input.setAttribute("readonly", ""); } catch (e2) {}
  }

  function renderWcQr(box, text) {
    if (!box) return;
    box.innerHTML = "";
    var make = window.qrcode;
    if (typeof make !== "function") {
      box.textContent = "QR을 만들지 못했어요. 아래 버튼이나 URI 복사를 사용해 주세요.";
      return;
    }
    try {
      var qr = make(0, "M");
      qr.addData(text);
      qr.make();
      box.innerHTML = typeof qr.createSvgTag === "function" ? qr.createSvgTag({ scalable: true, margin: 2 }) : "";
      var svg = box.firstChild;
      if (svg && svg.style) {
        svg.style.width = "100%";
        svg.style.height = "auto";
        svg.style.background = "#fff";
        svg.style.borderRadius = "12px";
        svg.style.display = "block";
      }
    } catch (e) {
      box.textContent = "QR을 만들지 못했어요. 아래 버튼이나 URI 복사를 사용해 주세요.";
    }
  }

  function ensureWcPanel() {
    if (wcPanel && wcPanel.isConnected !== false) return wcPanel;
    var existing = document.getElementById("coineasy-wc");
    if (existing) { wcPanel = existing; return wcPanel; }
    var section = document.createElement("section");
    section.id = "coineasy-wc";
    section.className = "card card-wc";
    section.hidden = true;
    section.innerHTML = ""
      + "<h2>WalletConnect</h2>"
      + "<p>같은 전화에서는 아래 지갑 버튼으로 연결하세요. QR은 다른 기기의 지갑으로 스캔할 수 있어요. 지갑에서 승인한 뒤 이 화면으로 돌아와 주세요.</p>"
      + '<div class="wc-qr" id="coineasy-wc-qr" aria-hidden="false"></div>'
      + '<input id="coineasy-wc-uri" class="wc-uri" readonly value="">'
      + '<div class="wallet-links">'
      + '<button type="button" class="pill pill-white" data-wc="metamask">MetaMask로 연결</button>'
      + '<button type="button" class="pill pill-white" data-wc="okx">OKX로 연결</button>'
      + '<button type="button" class="pill pill-white" data-wc="trust">Trust로 연결</button>'
      + '<button type="button" class="pill pill-ghost" data-wc-copy>URI 복사</button>'
      + '<button type="button" class="pill pill-ghost" data-wc-close>닫기</button>'
      + "</div>";
    var anchor = document.getElementById("wallet-wc-secondary") || document.getElementById("wallet-help");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(section, anchor);
    else if (document.body) document.body.appendChild(section);
    wcPanel = section;
    return wcPanel;
  }

  function showWcPanel(uri, force) {
    if (!inTelegram() || !uri) return;
    var wcUri = extractWcUri(uri) || (/^wc:/i.test(uri) ? uri : "");
    if (!wcUri) return;
    if (!force && wcUri === wcDismissedUri) return;
    if (wcUri !== wcDismissedUri) wcDismissedUri = "";
    wcCurrentUri = wcUri;
    var panel = ensureWcPanel();
    if (!panel) return;
    panel.hidden = false;
    var input = document.getElementById("coineasy-wc-uri");
    if (input) input.value = wcUri;
    renderWcQr(document.getElementById("coineasy-wc-qr"), wcUri);
    try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
  }

  function hideWcPanel() {
    if (wcCurrentUri) wcDismissedUri = wcCurrentUri;
    if (wcPanel) wcPanel.hidden = true;
  }

  var originalOpen = window.open;
  window.open = function (url, target, features) {
    if (!inTelegram() || url == null || url === "") {
      return originalOpen ? originalOpen.call(window, url, target, features) : null;
    }
    var href = String(url);
    var wcUri = extractWcUri(href);
    if (wcUri) {
      showWcPanel(wcUri, true);
      return null;
    }
    if (/^https?:\/\//i.test(href)) {
      openHttps(href);
      return null;
    }
    return originalOpen ? originalOpen.call(window, url, target, features) : null;
  };

  document.addEventListener("click", function (event) {
    var wcTarget = event.target && event.target.closest ? event.target.closest("[data-wc],[data-wc-copy],[data-wc-close]") : null;
    if (wcTarget && wcCurrentUri) {
      if (wcTarget.hasAttribute("data-wc-close")) {
        event.preventDefault();
        hideWcPanel();
        return;
      }
      if (wcTarget.hasAttribute("data-wc-copy")) {
        event.preventDefault();
        copyText(wcCurrentUri);
        wcTarget.textContent = "복사 완료 ✓";
        try {
          window.setTimeout(function () { wcTarget.textContent = "URI 복사"; }, 1800);
        } catch (e) {}
        return;
      }
      var wcKind = wcTarget.getAttribute("data-wc");
      var links = wcUniversalLinks(wcCurrentUri);
      if (wcKind && links[wcKind]) {
        event.preventDefault();
        openHttps(links[wcKind]);
        return;
      }
    }
    var assetBar = document.getElementById("asset-presets");
    var assetBtn = assetBar && !assetBar.hidden && event.target && event.target.closest
      ? event.target.closest("[data-asset-preset]")
      : null;
    if (assetBtn && assetBtn.hasAttribute && assetBtn.hasAttribute("data-asset-preset")) {
      event.preventDefault();
      applyAssetPreset(assetBtn.getAttribute("data-asset-preset"));
      return;
    }
    var presetBar = document.getElementById("amount-presets");
    var presetBtn = presetBar && !presetBar.hidden && event.target && event.target.closest
      ? event.target.closest("[data-amount-preset]")
      : null;
    if (presetBtn && presetBtn.hasAttribute && presetBtn.hasAttribute("data-amount-preset")) {
      event.preventDefault();
      applyAmountPreset(presetBtn.getAttribute("data-amount-preset"));
      return;
    }
    var target = event.target && event.target.closest ? event.target.closest("[data-open],[data-external]") : null;
    if (!target) return;
    var kind = target.getAttribute("data-open");
    if (kind === "metamask" || kind === "trust" || kind === "okx" || kind === "phantom" || kind === "browser") {
      event.preventDefault();
      if (target.getAttribute("data-wallet-browser") === "1" && kind !== "browser") {
        openInWalletBrowser(kind);
      } else {
        openWallet(kind);
      }
      return;
    }
    if (target.hasAttribute("data-external") && target.href) {
      event.preventDefault();
      openHttps(target.href);
    }
  });

  function walletName(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .replace(/\s+(installed|disconnect|connected)\b.*/, "")
      .trim();
  }

  function walletLists() {
    var found = [];
    if (!document.querySelectorAll) return found;
    var inputs = document.querySelectorAll('input[placeholder="Select your wallet"]');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i];
      for (var depth = 0; depth < 8 && el; depth++) {
        var ul = el.querySelector ? el.querySelector("ul") : null;
        if (ul) {
          found.push(ul);
          break;
        }
        el = el.parentElement;
      }
    }
    return found;
  }

  function observeShadowRoot(sr) {
    if (!sr || sr.__coineasyObserved || !window.MutationObserver) return;
    sr.__coineasyObserved = true;
    try {
      new window.MutationObserver(function () { harvestWcUri(sr, 0); checkWcConnected(); }).observe(
        sr,
        { childList: true, subtree: true, attributes: true, attributeFilter: ["uri", "data-uri"] }
      );
    } catch (e) {}
  }

  function harvestWcUri(root, depth) {
    if (!inTelegram()) return;
    var level = typeof depth === "number" ? depth : 0;
    if (level > 6) return;
    var scope = root && root.querySelectorAll ? root : document;
    var nodes = [];
    try {
      nodes = scope.querySelectorAll
        ? scope.querySelectorAll('wcm-qrcode, w3m-qrcode, wui-qr-code, [uri^="wc:"], [data-uri^="wc:"]')
        : [];
    } catch (e) {}
    for (var i = 0; i < nodes.length; i++) {
      var uri = nodes[i].uri || (nodes[i].getAttribute && (nodes[i].getAttribute("uri") || nodes[i].getAttribute("data-uri"))) || "";
      if (uri) showWcPanel(uri);
    }
    var all = [];
    try { all = scope.querySelectorAll ? scope.querySelectorAll("*") : []; } catch (e2) {}
    for (var j = 0; j < all.length; j++) {
      var sr = all[j] && all[j].shadowRoot;
      if (sr) {
        observeShadowRoot(sr);
        harvestWcUri(sr, level + 1);
      }
    }
  }

  function checkWcConnected() {
    if (!wcPanel || wcPanel.hidden) return;
    var root = document.getElementById("squid-root");
    var txt = (root && root.textContent) || "";
    if (
      /0x[0-9a-fA-F]{4}(?:\.{2,3}|\u2026)[0-9a-fA-F]{4}/.test(txt) ||
      /[1-9A-HJ-NP-Za-km-z]{4}(?:\.{2,3}|\u2026)[1-9A-HJ-NP-Za-km-z]{4}/.test(txt)
    ) {
      hideWcPanel();
    }
  }

  if (window.Element && window.Element.prototype && typeof window.Element.prototype.attachShadow === "function") {
    var origAttachShadow = window.Element.prototype.attachShadow;
    window.Element.prototype.attachShadow = function (init) {
      var sr = origAttachShadow.call(this, init);
      if (init && init.mode === "open") {
        observeShadowRoot(sr);
        harvestWcUri(sr, 0);
      }
      return sr;
    };
  }

  function kickRelayer() {
    try { window.dispatchEvent(new Event("focus")); } catch (e) {}
  }

  try {
    window.addEventListener("pageshow", kickRelayer);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) kickRelayer();
    });
  } catch (e) {}

  if (navigator.clipboard && navigator.clipboard.writeText) {
    var originalWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = function (text) {
      if (inTelegram() && extractWcUri(text)) showWcPanel(text);
      return originalWrite(text);
    };
  }

  function scanWalletList() {
    if (!inTelegram()) return;
    var lists = walletLists();
    for (var i = 0; i < lists.length; i++) {
      var children = lists[i].children || [];
      for (var j = 0; j < children.length; j++) {
        var row = children[j];
        var title = row.querySelector ? row.querySelector(".tw-text-grey-300") : null;
        var name = walletName((title && title.textContent) || row.textContent);
        if (HIDE_WALLET_NAMES[name]) {
          if (row.style) row.style.display = "none";
          try { if (row.setAttribute) row.setAttribute("data-coineasy-hidden", "1"); } catch (e) {}
        }
      }
    }
  }

  document.addEventListener("click", function (event) {
    if (!inTelegram() || !event.target) return;
    var lists = walletLists();
    if (!lists.length) return;
    var node = event.target;
    var list = null;
    for (var i = 0; i < lists.length; i++) {
      var ul = lists[i];
      if (ul.contains && ul.contains(node)) {
        list = ul;
        break;
      }
      var walk = node;
      for (var d = 0; d < 12 && walk; d++) {
        if (walk === ul) { list = ul; break; }
        walk = walk.parentElement;
      }
      if (list) break;
    }
    if (!list || !list.children) return;
    var row = node;
    var hit = null;
    for (var up = 0; up < 12 && row; up++) {
      for (var c = 0; c < list.children.length; c++) {
        if (list.children[c] === row) { hit = row; break; }
      }
      if (hit) break;
      row = row.parentElement;
    }
    if (!hit) return;
    var title = hit.querySelector ? hit.querySelector(".tw-text-grey-300") : null;
    var name = walletName((title && title.textContent) || hit.textContent);
    var dest = INTERCEPT_TO[name];
    if (dest || HIDE_WALLET_NAMES[name]) {
      if (event.preventDefault) event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      if (dest) openWallet(dest);
    }
  }, true);

  if (window.MutationObserver) {
    try {
      new window.MutationObserver(function () { scanWalletList(); harvestWcUri(document, 0); checkWcConnected(); }).observe(
        document.documentElement || document.body,
        { childList: true, subtree: true }
      );
    } catch (e) {}
  }
  scanWalletList();
  harvestWcUri(document, 0);

  function syncBootUi() {
    applyWalletLayout();
    syncAssetPresets();
    syncAmountPresets();
  }

  syncBootUi();
  try { document.addEventListener("DOMContentLoaded", syncBootUi); } catch (e) {}
  try { window.addEventListener("load", syncBootUi); } catch (e) {}
  try { window.addEventListener("resize", applyWalletLayout); } catch (e) {}
  try { window.addEventListener("orientationchange", applyWalletLayout); } catch (e) {}
})();
