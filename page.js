(function () {
  // Telegram Mini App chrome: black header, no swipe-to-close while scrolling
  // the swap card, and external links opened the Telegram way.
  var FALLBACK_MS = 1500;
  var HIDE_WALLET_NAMES = {
    "browser extension": true,
    "mobile wallet": true
  };
  var INTERCEPT_TO = {
    metamask: "metamask",
    "okx wallet": "okx",
    okx: "okx",
    "trust wallet": "trust",
    trust: "trust",
    phantom: "phantom",
    solflare: "solflare",
    "bitget wallet": "bitget",
    bitget: "bitget",
    "coinbase wallet": "coinbase",
    coinbase: "coinbase"
  };
  var connectedInfo = null;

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

  function needsWalletAppHandoff() {
    return inTelegram() || (isMobileUi() && !hasInjectedWallet());
  }

  function isSolanaSwap() {
    var boot = window.__coineasyBoot;
    var init = boot && boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
    if (!init) return false;
    var f = init.from && init.from.chainId ? String(init.from.chainId) : "";
    var t = init.to && init.to.chainId ? String(init.to.chainId) : "";
    return f === "solana-mainnet-beta" || t === "solana-mainnet-beta";
  }

  function hasMobileUserAgent() {
    var nav = window.navigator;
    var ua = nav && nav.userAgent ? String(nav.userAgent) : "";
    if (!ua) return false;
    return /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobile|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|Twitter/i.test(ua);
  }

  function isMobileUi() {
    var tg = getTg();
    if (tg) {
      var platform = String(tg.platform || "").toLowerCase();
      if (platform === "ios" || platform === "android") return true;
      if (platform === "tdesktop" || platform === "macos" || platform === "linux") {
        return false;
      }
      if (platform === "web" || platform === "weba" || platform === "webk") {
        if (hasMobileUserAgent()) return true;
        try {
          return !!(window.matchMedia && window.matchMedia("(max-width: 640px)").matches);
        } catch (e0) {
          return false;
        }
      }
    }
    if (hasMobileUserAgent()) return true;
    try {
      return !!(window.matchMedia && window.matchMedia("(max-width: 640px)").matches);
    } catch (e) {
      return false;
    }
  }

  function shortAddress(addr) {
    var s = String(addr || "").trim();
    if (s.length <= 12) return s;
    return s.slice(0, 6) + "…" + s.slice(-4);
  }

  function activeRouteStepNote(sol) {
    if (sol) {
      return "솔라나는 지갑 앱에서 열어야 연결돼요. 아래 Phantom 버튼 한 번이면 끝나요.";
    }
    var boot = window.__coineasyBoot;
    var init = boot && boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
    if (init && init.from && init.to && init.from.chainId && init.to.chainId) {
      var amt = String(amountOverride || (boot && boot.amount) || "").trim();
      var amtLabel = amt ? (" ($" + amt + ")") : "";
      if (init.from.address && ETH_ADDRESSES[String(init.from.address).toLowerCase()] && amt) {
        amtLabel = " (" + amt + ")";
      }
      return "선택한 " + chainLabel(init.from.chainId) + " → " + chainLabel(init.to.chainId) + amtLabel + " 조건 그대로 OKX · MetaMask에서 바로 열려요.";
    }
    return "쓰는 지갑 버튼 한 번이면 종목·수량 그대로 지갑에서 열려요.";
  }

  function applyWalletLayout() {
    var inWallet = inWalletBrowser();
    var mobile = isMobileUi();
    var tgMode = inTelegram();
    var sol = isSolanaSwap();
    var isConnected = !!(connectedInfo && connectedInfo.address);
    var primary = document.getElementById("wallet-primary");
    var desktopTg = document.getElementById("wallet-desktop-tg");
    var secondary = document.getElementById("wallet-wc-secondary");
    var help = document.getElementById("wallet-help");
    var hint = document.getElementById("wallet-browser-hint");
    var connectedBanner = document.getElementById("wallet-connected-banner");
    var stepNote = document.getElementById("wallet-step-note");
    var primaryPhantom = document.getElementById("wallet-primary-phantom");
    var primarySolflare = document.getElementById("wallet-primary-solflare");
    var primaryOkx = document.getElementById("wallet-primary-okx");
    var helpPhantom = document.getElementById("wallet-help-phantom");
    if (primary) primary.hidden = isConnected || inWallet || !mobile;
    if (desktopTg) desktopTg.hidden = isConnected || inWallet || mobile || !tgMode;
    if (secondary) secondary.hidden = isConnected || inWallet || !mobile || sol;
    if (help) help.hidden = isConnected || inWallet || mobile;
    if (hint) hint.hidden = isConnected || !inWallet;
    if (connectedBanner) {
      if (isConnected) {
        connectedBanner.textContent = "지갑 연결 완료 (" + shortAddress(connectedInfo.address) + ") — 아래 위젯에서 Swap 버튼을 눌러 서명하세요.";
        connectedBanner.hidden = false;
      } else {
        connectedBanner.hidden = true;
      }
    }
    if (stepNote) {
      stepNote.textContent = activeRouteStepNote(sol);
    }
    if (primaryPhantom) primaryPhantom.hidden = !sol;
    if (primarySolflare) primarySolflare.hidden = !sol;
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

  var TG_CHROME_PARAMS = [
    "tgWebAppData",
    "tgWebAppVersion",
    "tgWebAppPlatform",
    "tgWebAppThemeParams",
    "tgWebAppBotInline",
    "tgWebAppDefaultColors"
  ];

  function ensurePrefillInSearch(rawSearch, boot) {
    var cleanRaw = String(rawSearch || "");
    var params = new URLSearchParams(cleanRaw.replace(/^\?/, ""));
    var removedChrome = false;
    for (var i = 0; i < TG_CHROME_PARAMS.length; i++) {
      if (params.has(TG_CHROME_PARAMS[i])) {
        params.delete(TG_CHROME_PARAMS[i]);
        removedChrome = true;
      }
    }
    var hasRoute = !!(
      params.get("fromChain") ||
      params.get("from_chain") ||
      params.get("tgWebAppStartParam") ||
      params.get("startapp")
    );
    if (!hasRoute && boot) {
      if (boot.startParam) {
        params.set("tgWebAppStartParam", String(boot.startParam));
        var strWithStart = params.toString();
        return strWithStart ? "?" + strWithStart : "";
      }
      var init = boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
      if (init && init.from && init.to && init.from.chainId && init.from.address && init.to.chainId && init.to.address) {
        params.set("fromChain", String(init.from.chainId));
        params.set("fromToken", String(init.from.address));
        params.set("toChain", String(init.to.chainId));
        params.set("toToken", String(init.to.address));
        var bootAmt = String(amountOverride || boot.amount || "").trim();
        if (bootAmt && !params.get("amount") && !params.get("fromAmount") && !params.get("from_amount")) {
          params.set("amount", bootAmt);
        }
        return "?" + params.toString();
      }
    }
    if (removedChrome) {
      var strCleaned = params.toString();
      return strCleaned ? "?" + strCleaned : "";
    }
    return cleanRaw;
  }

  function withAmountInSearch(search, amount) {
    var params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    params.delete("fromAmount");
    params.delete("from_amount");
    params.set("amount", amount);
    return "?" + params.toString();
  }

  function walletBaseUrl() {
    try {
      var meta = document.querySelector ? document.querySelector('meta[name="coineasy-wallet-base"]') : null;
      var val = meta && meta.getAttribute ? String(meta.getAttribute("content") || "").trim() : "";
      if (/^https:\/\/[a-z0-9.-]+\//i.test(val)) return val;
    } catch (e) {}
    return "";
  }

  function swapUrl() {
    var loc = window.location;
    var boot = window.__coineasyBoot;
    var search = ensurePrefillInSearch(loc.search || "", boot);
    if (amountOverride) {
      search = withAmountInSearch(search, amountOverride);
    }
    var customBase = walletBaseUrl();
    if (customBase && String(loc.origin || "").toLowerCase().indexOf("squidkorea.netlify.app") !== -1) {
      return customBase.replace(/\?.*$/, "") + search;
    }
    return loc.origin + loc.pathname + search;
  }

  (function redirectNetlifyWalletBrowserToFirstParty() {
    try {
      var customBase = walletBaseUrl();
      if (!customBase || inTelegram()) return;
      var loc = window.location;
      if (!loc || String(loc.hostname || "").toLowerCase() !== "squidkorea.netlify.app") return;
      if (!hasInjectedWallet()) return;
      var target = customBase.replace(/\?.*$/, "") + (loc.search || "") + (loc.hash || "");
      if (typeof loc.replace === "function") {
        loc.replace(target);
      }
    } catch (eRedir) {}
  })();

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
      ? [["0.01", "0.01 ETH"], ["0.05", "0.05 ETH"], ["0.1", "0.1 ETH"], ["0.005", "0.005 ETH"]]
      : [["5", "$5"], ["20", "$20"], ["100", "$100"], ["2", "$2 첫스왑"]];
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
        var baseSearch = ensurePrefillInSearch(window.location.search || "", window.__coineasyBoot);
        var nextSearch = withAmountInSearch(baseSearch, clean);
        window.history.replaceState(null, "", (window.location.pathname || "/") + nextSearch);
      }
    } catch (e2) {}
    syncAmountPresets();
    applyWalletLayout();
  }

  var ASSET_PRESETS = {
    bnb_base: {
      fromChain: "56",
      toChain: "8453",
      toToken: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      route: "추천 루트: BNB Chain USDC → Base USDC · 단일 트랜잭션 크로스체인 브릿지",
      tip: "인사이트: 별도 브릿지·도착 체인 가스 걱정 없이 BNB Chain 스테이블코인을 Base 생태계로 한 번에 옮기는 크로스체인 루트예요. 스왑 완료 후 아래 원탭 인증으로 XP 보너스를 챙기세요.",
      researchUrl: "https://scan.squidrouter.com/",
      researchLabel: "Squid 스캔"
    },
    bnb_virtual: {
      fromChain: "56",
      toChain: "8453",
      toToken: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b",
      route: "추천 루트: BNB Chain USDC → Base $VIRTUAL · 브릿지+스왑 원탭 직결",
      tip: "인사이트: BNB Chain USDC에서 브릿지와 DEX 스왑을 따로 할 필요 없이 한 번의 서명으로 Base AI 에이전트 생태계 기축 토큰 $VIRTUAL로 바로 교환해요.",
      researchUrl: "https://www.coingecko.com/en/coins/virtual-protocol",
      researchLabel: "CoinGecko 리서치"
    },
    ant: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe",
      route: "추천 루트: Solana USDC → $ANT (Solana) · Phantom 원탭 서명 권장",
      tip: "인사이트: Claude AI 개발사 Anthropic 지분 가치에 연동된 토큰화 증권(Backpack Securities 발행 · Sunrise 지원)이에요. DYOR 체크: 발행사 약관·상환 조건과 온체인 유동성 깊이를 확인하세요 (타 체인 USDC는 먼저 솔라나 USDC로 스왑).",
      researchUrl: "https://www.sunrise.xyz/",
      researchLabel: "Sunrise 공식"
    },
    nvdax: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
      route: "추천 루트: Solana USDC → $NVDAx (Solana) · 무계좌 온체인 보관",
      tip: "인사이트: AI 반도체 대표주 NVIDIA 주가를 1:1 실물 담보로 추종하는 Backed Finance(xStocks) 토큰이에요. DYOR 체크: 미국 정규장 외 시간대 스프레드(괴리율)와 발행사 준비금 공시를 확인하세요.",
      researchUrl: "https://xstocks.fi/",
      researchLabel: "xStocks 공시"
    },
    tslax: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
      route: "추천 루트: Solana USDC → $TSLAx (Solana) · 소수점 단위 스왑 가능",
      tip: "인사이트: 전기차·로보틱스 기업 Tesla 주가를 1:1 추종하는 xStocks 실물 담보 토큰이에요. DYOR 체크: 의결권 미포함 구조와 미 증시 개장/휴장 시 유동성 차이를 비교해 보세요.",
      researchUrl: "https://xstocks.fi/",
      researchLabel: "xStocks 공시"
    },
    spyx: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
      route: "추천 루트: Solana USDC → $SPYX (Solana) · 미 대형주 500 분산 노출",
      tip: "인사이트: S&P 500 ETF 가치를 온체인에서 추종하는 xStocks 담보형 토큰이에요. DYOR 체크: 기초 ETF 추적 오차와 솔라나 DEX 풀 슬리피지를 확인하세요.",
      researchUrl: "https://xstocks.fi/",
      researchLabel: "xStocks 공시"
    },
    openai: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "PreweJYECqtQwBtpxHL171nL2K6umo692gTm7Q3rpgF",
      route: "추천 루트: Solana USDC → $OPENAI (Solana) · Phantom 지갑 서명",
      tip: "인사이트: ChatGPT 개발사 OpenAI 비상장 기업가치를 추종하는 PreStocks 기반 솔라나 토큰이에요. DYOR 체크: Pre-IPO 가격 추종 구조(실제 의결권 유무)와 장외 밸류에이션 대비 괴리율을 꼭 확인하세요.",
      researchUrl: "https://prestocks.com/",
      researchLabel: "PreStocks 안내"
    },
    spcxc: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0xb2000000000000000000007b9fcbd005511acbd5",
      route: "추천 루트: Base USDC → $SPCXc (Base) · 낮은 가스비 · EVM 직결",
      tip: "인사이트: 우주·스타링크 기업 SpaceX 비상장 가치를 추종하는 Base 체인 토큰화 주식이에요. DYOR 체크: 직접 지분과 다른 가격 노출 구조인지, 컨트랙트 유동성 규모가 충분한지 확인하세요.",
      researchUrl: "https://basescan.org/token/0xb2000000000000000000007b9fcbd005511acbd5",
      researchLabel: "토큰 상세"
    },
    vvv: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf",
      route: "추천 루트: Base USDC → $VVV (Base) · 트렌딩 탈중앙 AI 인프라",
      tip: "인사이트: 프라이버시 중심 무검열 추론 API 네트워크 Venice AI의 유틸리티·스테이킹 토큰이에요. DYOR 체크: 스테이킹 인플레이션율과 Base 풀 유동성·일일 거래량을 확인하세요.",
      researchUrl: "https://www.coingecko.com/en/coins/venice-token",
      researchLabel: "CoinGecko 리서치"
    },
    pengu: {
      fromChain: "solana-mainnet-beta",
      toChain: "solana-mainnet-beta",
      toToken: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv",
      route: "추천 루트: Solana USDC → $PENGU (Solana) · 글로벌 IP 커뮤니티 코인",
      tip: "인사이트: Pudgy Penguins NFT·실물 리테일 IP 생태계의 공식 솔라나 커뮤니티 토큰이에요. DYOR 체크: 밈·IP 섹터 특성상 높은 변동성과 토큰 분배·락업 일정을 확인하세요.",
      researchUrl: "https://www.coingecko.com/en/coins/pudgy-penguins",
      researchLabel: "CoinGecko 리서치"
    },
    virtual: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b",
      route: "추천 루트: Base USDC → $VIRTUAL (Base) · Base 대표 AI 에이전트 생태계",
      tip: "인사이트: 온체인 AI 에이전트 발행·라우팅의 기축 유동성 페어로 쓰이는 Virtuals Protocol 토큰이에요. DYOR 체크: 에이전트 런치패드 활성도와 공식 문서·토크노믹스를 확인하세요.",
      researchUrl: "https://www.coingecko.com/en/coins/virtual-protocol",
      researchLabel: "CoinGecko 리서치"
    },
    zora: {
      fromChain: "8453",
      toChain: "8453",
      toToken: "0x1111111111166b7fe7bd91427724b487980afc69",
      route: "추천 루트: Base USDC → $ZORA (Base) · 온체인 미디어·크리에이터 네트워크",
      tip: "인사이트: 게시물 자체가 거래 가능한 온체인 미디어 프로토콜 Zora의 생태계 토큰이에요. DYOR 체크: 유통 물량 언락 일정과 프로토콜 수수료 지표를 확인하세요.",
      researchUrl: "https://www.coingecko.com/en/coins/zora",
      researchLabel: "CoinGecko 리서치"
    },
    base_arb: {
      fromChain: "8453",
      toChain: "42161",
      toToken: "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
      defaultAmount: "2",
      route: "추천 루트: Base USDC → Arbitrum USDC ($2~) · 0x 지갑 원탭 자동 인증 1순위",
      tip: "인사이트: 등록한 0x 개인 지갑에서 가장 빠르고 저렴하게 첫 스왑 미션(+50 XP & 리워드 출금 해금)을 달성할 수 있는 대표 크로스체인 루트예요.",
      researchUrl: "https://scan.squidrouter.com/",
      researchLabel: "Squid 스캔"
    },
    base_ant: {
      fromChain: "8453",
      toChain: "solana-mainnet-beta",
      toToken: "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe",
      route: "추천 루트: Base USDC → Solana $ANT · 0x 지갑 출발 크로스체인 직결",
      tip: "인사이트: 등록한 0x 지갑(Base USDC)으로 서명하고 도착 솔라나 지갑으로 Anthropic($ANT)을 바로 받는 크로스체인 루트예요. 0x 첫 스왑 자동 인증까지 한 번에 인정돼요.",
      researchUrl: "https://www.sunrise.xyz/",
      researchLabel: "Sunrise 공식"
    },
    base_nvdax: {
      fromChain: "8453",
      toChain: "solana-mainnet-beta",
      toToken: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
      route: "추천 루트: Base USDC → Solana $NVDAx · 0x 지갑 출발 크로스체인 직결",
      tip: "인사이트: 등록한 0x 지갑(Base USDC)에서 별도 브릿지 없이 NVIDIA 토큰화 주식($NVDAx)으로 바로 건너가는 크로스체인 루트예요. 0x 첫 스왑 자동 인증까지 한 번에 인정돼요.",
      researchUrl: "https://xstocks.fi/",
      researchLabel: "xStocks 공시"
    }
  };

  var DEFAULT_ASSET_TIP = "인사이트 & DYOR: 종목을 선택하면 최적 USDC 출발 체인 추천 루트와 발행·담보 구조 인사이트, 컨트랙트·유동성 검증 링크가 표시돼요.";
  var CANONICAL_SKIP_DYOR = {
    "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee": true,
    "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619": true,
    "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": true,
    "0xaf88d065e77c8cc2239327c5edb3a432268e5831": true,
    "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": true,
    "0x0b2c639c533813f4aa9d7837caf62653d097ff85": true,
    "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359": true,
    "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": true,
    "epjfwdd5aufqssqem2qn1xzybapc8g4weggkzwytdt1v": true
  };

  function explorerInfo(chainId, address) {
    var cid = String(chainId || "");
    var addr = String(address || "");
    if (!addr || CANONICAL_SKIP_DYOR[addr.toLowerCase()]) return null;
    if (cid === "solana-mainnet-beta") {
      return {
        explorer: "https://solscan.io/token/" + encodeURIComponent(addr),
        explorerLabel: "Solscan 컨트랙트",
        chart: "https://dexscreener.com/solana/" + encodeURIComponent(addr)
      };
    }
    var evmMap = {
      "8453": ["https://basescan.org/token/", "Basescan 컨트랙트", "base"],
      "42161": ["https://arbiscan.io/token/", "Arbiscan 컨트랙트", "arbitrum"],
      "1": ["https://etherscan.io/token/", "Etherscan 컨트랙트", "ethereum"],
      "10": ["https://optimistic.etherscan.io/token/", "OP Explorer", "optimism"],
      "137": ["https://polygonscan.com/token/", "Polygonscan", "polygon"],
      "56": ["https://bscscan.com/token/", "BscScan 컨트랙트", "bsc"]
    };
    if (Object.prototype.hasOwnProperty.call(evmMap, cid) && /^0x[0-9a-fA-F]{40}$/.test(addr)) {
      var row = evmMap[cid];
      return {
        explorer: row[0] + addr,
        explorerLabel: row[1],
        chart: "https://dexscreener.com/" + row[2] + "/" + addr
      };
    }
    return null;
  }

  function chainLabel(chainId) {
    var map = {
      "8453": "Base",
      "42161": "Arbitrum",
      "1": "Ethereum",
      "10": "Optimism",
      "137": "Polygon",
      "56": "BNB Chain",
      "solana-mainnet-beta": "Solana"
    };
    return map[String(chainId || "")] || String(chainId || "");
  }

  var NEWS_QUERIES = {
    bnb_virtual: '"Virtuals Protocol" VIRTUAL',
    base_ant: '("안트로픽" OR "Anthropic") AI',
    base_nvdax: '("엔비디아" OR "NVIDIA") NVDA',
    ant: '("안트로픽" OR "Anthropic") AI',
    nvdax: '("엔비디아" OR "NVIDIA") NVDA',
    tslax: '("테슬라" OR "Tesla") TSLA',
    spyx: '"S&P 500" 증시',
    openai: '("OpenAI" OR "오픈AI") ChatGPT',
    spcxc: '("SpaceX" OR "스페이스X") 스타십',
    vvv: '("Venice Token" OR "Venice AI") VVV',
    pengu: '("Pudgy Penguins" OR "PENGU")',
    virtual: '"Virtuals Protocol" VIRTUAL',
    zora: '"Zora" Base crypto'
  };
  var NEWS_ASSET_ALIAS = {
    base_ant: "ant",
    base_nvdax: "nvdax",
    bnb_virtual: "virtual"
  };
  var lastNewsRequestKey = "";

  function googleNewsUrl(query) {
    return "https://news.google.com/search?q=" + encodeURIComponent(query) + "&hl=ko&gl=KR&ceid=KR:ko";
  }

  function newsEndpointBase() {
    var loc = window.location || {};
    var host = String(loc.hostname || loc.origin || "").toLowerCase();
    if (host.indexOf("netlify.app") !== -1) return "";
    return "https://squidkorea.netlify.app";
  }

  var funnelSeen = {};

  function currentSurface() {
    if (inTelegram()) return "tg_miniapp";
    if (inWalletBrowser()) return "wallet_browser";
    if (isMobileUi()) return "mobile_web";
    return "desktop_web";
  }

  function currentAssetTag() {
    var boot = window.__coineasyBoot;
    var init = boot && boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
    var fromAsset = init && init.from ? init.from : null;
    var fromChain = fromAsset && fromAsset.chainId ? String(fromAsset.chainId) : "";
    var toAsset = init && init.to ? init.to : null;
    var toAddr = toAsset && toAsset.address ? String(toAsset.address).toLowerCase() : "";
    if (!toAddr) return "default";
    var fallbackMatch = "";
    for (var k in ASSET_PRESETS) {
      if (Object.prototype.hasOwnProperty.call(ASSET_PRESETS, k)) {
        if (ASSET_PRESETS[k].toToken.toLowerCase() === toAddr) {
          if (fromChain && String(ASSET_PRESETS[k].fromChain) === fromChain) return k;
          if (!fallbackMatch) fallbackMatch = k;
        }
      }
    }
    if (fallbackMatch) return fallbackMatch;
    if (ETH_ADDRESSES[toAddr]) return "eth";
    if (CANONICAL_SKIP_DYOR[toAddr]) return "usdc";
    return "custom";
  }

  function currentChainTag() {
    if (isSolanaSwap()) return "solana";
    var boot = window.__coineasyBoot;
    var init = boot && boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
    var toChain = init && init.to && init.to.chainId ? String(init.to.chainId) : "";
    var map = { "8453": "base", "42161": "arbitrum", "1": "ethereum", "10": "optimism", "137": "polygon", "56": "bnb" };
    return map[toChain] || "evm";
  }

  function detectedWalletKind() {
    if (window.okxwallet) return "okx";
    if (window.phantom && window.phantom.solana) return "phantom";
    if (window.solflare) return "solflare";
    if (window.ethereum && window.ethereum.isMetaMask) return "metamask";
    if (window.ethereum && window.ethereum.isTrust) return "trust";
    if (window.ethereum && window.ethereum.isCoinbaseWallet) return "coinbase";
    if (hasInjectedWallet()) return "injected";
    return "wc";
  }

  function sanitizeFunnelTag(val, fallback) {
    var s = String(val || "").trim().toLowerCase();
    if (!s || /^0x[0-9a-f]{4,}$/i.test(s) || !/^[a-z0-9_-]{1,16}$/.test(s)) {
      return fallback || "none";
    }
    return s;
  }

  function trackFunnel(stage, extra, oncePerSession) {
    var cleanStage = sanitizeFunnelTag(stage, "");
    if (!cleanStage) return;
    var opts = extra || {};
    var payload = {
      stage: cleanStage,
      surface: currentSurface(),
      asset: sanitizeFunnelTag(opts.asset || currentAssetTag(), "none"),
      wallet: sanitizeFunnelTag(opts.wallet, "none"),
      chain: sanitizeFunnelTag(opts.chain || currentChainTag(), "none")
    };
    if (oncePerSession) {
      var dedupeKey = cleanStage + ":" + payload.surface + ":" + payload.chain;
      if (funnelSeen[dedupeKey]) return;
      try {
        if (window.sessionStorage && window.sessionStorage.getItem("ce_fnl_" + dedupeKey)) {
          funnelSeen[dedupeKey] = true;
          return;
        }
        if (window.sessionStorage) {
          window.sessionStorage.setItem("ce_fnl_" + dedupeKey, "1");
        }
      } catch (e0) {}
      funnelSeen[dedupeKey] = true;
    }
    if (typeof window.__coineasyTrackHook === "function") {
      try { window.__coineasyTrackHook(payload); } catch (e1) {}
    }
    var endpoint = newsEndpointBase() + "/api/funnel";
    var body = JSON.stringify(payload);
    var nav = window.navigator;
    if (nav && typeof nav.sendBeacon === "function") {
      try { nav.sendBeacon(endpoint, body); return; } catch (e2) {}
    }
    if (nav && typeof window.fetch === "function") {
      try {
        window.fetch(endpoint, { method: "POST", body: body, keepalive: true }).catch(function () {});
      } catch (e3) {}
    }
  }

  function loadAssetNews(activeKey, toChain, toAddr) {
    var box = document.getElementById("asset-news");
    var more = document.getElementById("asset-news-more");
    var list = document.getElementById("asset-news-list");
    if (!box || !more || !list) return;
    if (!activeKey && (!toAddr || CANONICAL_SKIP_DYOR[String(toAddr).toLowerCase()])) {
      box.hidden = true;
      lastNewsRequestKey = "";
      return;
    }
    var searchQuery = activeKey && NEWS_QUERIES[activeKey]
      ? NEWS_QUERIES[activeKey]
      : (chainLabel(toChain) + " " + String(toAddr).slice(0, 10) + " crypto");
    more.href = googleNewsUrl(searchQuery);
    more.textContent = (activeKey ? "최신 뉴스 더보기 ↗" : "토큰 뉴스 검색 ↗");
    box.hidden = false;

    var reqKey = activeKey ? ("asset:" + activeKey) : ("q:" + toChain + ":" + toAddr);
    if (reqKey === lastNewsRequestKey) return;
    lastNewsRequestKey = reqKey;
    list.innerHTML = "";

    var fallbackLi = document.createElement("li");
    var fallbackA = document.createElement("a");
    fallbackA.href = more.href;
    fallbackA.target = "_blank";
    fallbackA.rel = "noopener noreferrer";
    fallbackA.setAttribute("data-external", "");
    fallbackA.textContent = "실시간 주요 헤드라인 불러오는 중 · 탭하면 바로 열려요 ↗";
    fallbackLi.appendChild(fallbackA);
    list.appendChild(fallbackLi);

    if (typeof window.fetch !== "function") return;
    var newsAssetKey = activeKey ? (NEWS_ASSET_ALIAS[activeKey] || activeKey) : "";
    var apiUrl = newsEndpointBase() + "/api/news?" + (
      newsAssetKey
        ? ("asset=" + encodeURIComponent(newsAssetKey))
        : ("q=" + encodeURIComponent(chainLabel(toChain) + " " + String(toAddr).slice(0, 10)))
    );
    try {
      window.fetch(apiUrl).then(function (resp) {
        if (!resp || !resp.ok) return null;
        return resp.json();
      }).then(function (data) {
        if (lastNewsRequestKey !== reqKey || !data) return;
        if (data.moreUrl && String(data.moreUrl).indexOf("https://news.google.com/") === 0) {
          more.href = data.moreUrl;
        }
        var items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) {
          fallbackA.textContent = "Google 뉴스에서 관련 최신 기사 바로 확인하기 ↗";
          return;
        }
        list.innerHTML = "";
        for (var i = 0; i < items.length && i < 2; i++) {
          var it = items[i];
          if (!it || !it.title || String(it.url || "").indexOf("https://news.google.com/") !== 0) continue;
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = it.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.setAttribute("data-external", "");
          a.textContent = "• " + String(it.title);
          li.appendChild(a);
          if (it.source || it.date) {
            var meta = document.createElement("span");
            meta.className = "asset-news-meta";
            meta.textContent = "(" + [it.source, it.date].filter(Boolean).join(" · ") + ")";
            li.appendChild(meta);
          }
          list.appendChild(li);
        }
      }).catch(function () {
        if (lastNewsRequestKey === reqKey) {
          fallbackA.textContent = "Google 뉴스에서 관련 최신 기사 바로 확인하기 ↗";
        }
      });
    } catch (e) {}
  }

  function syncAssetPresets() {
    var bar = document.getElementById("asset-presets");
    var tipEl = document.getElementById("asset-tip");
    var routeEl = document.getElementById("asset-route");
    var linksWrap = document.getElementById("asset-dyor-links");
    var expLink = document.getElementById("dyor-explorer");
    var chartLink = document.getElementById("dyor-chart");
    var resLink = document.getElementById("dyor-research");
    var noteEl = document.getElementById("asset-dyor-note");
    if (!bar) return;
    var boot = window.__coineasyBoot;
    var init = boot && boot.config && boot.config.initialAssets ? boot.config.initialAssets : null;
    var fromAsset = init && init.from ? init.from : null;
    var toAsset = init && init.to ? init.to : null;
    var toAddr = toAsset && toAsset.address ? String(toAsset.address) : "";
    var toChain = toAsset && toAsset.chainId ? String(toAsset.chainId) : "";
    var fromChain = fromAsset && fromAsset.chainId ? String(fromAsset.chainId) : "";
    var activeKey = "";
    var fallbackKey = "";
    for (var k in ASSET_PRESETS) {
      if (Object.prototype.hasOwnProperty.call(ASSET_PRESETS, k)) {
        if (ASSET_PRESETS[k].toToken.toLowerCase() === toAddr.toLowerCase()) {
          if (fromChain && String(ASSET_PRESETS[k].fromChain) === fromChain) {
            activeKey = k;
            break;
          }
          if (!fallbackKey) fallbackKey = k;
        }
      }
    }
    if (!activeKey) activeKey = fallbackKey;
    var buttons = bar.children || [];
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var key = btn.getAttribute ? btn.getAttribute("data-asset-preset") : "";
      if (btn.setAttribute) {
        btn.setAttribute("aria-pressed", key && key === activeKey ? "true" : "false");
      }
    }
    var preset = activeKey && ASSET_PRESETS[activeKey] ? ASSET_PRESETS[activeKey] : null;
    var dyor = explorerInfo(toChain, toAddr);
    if (routeEl) {
      if (preset && preset.route) {
        routeEl.textContent = preset.route;
        routeEl.hidden = false;
      } else if (dyor && fromAsset) {
        routeEl.textContent = "추천 루트: " + chainLabel(fromAsset.chainId) + " USDC → " + chainLabel(toChain) + " 토큰 (" + toAddr.slice(0, 6) + "…" + toAddr.slice(-4) + ")";
        routeEl.hidden = false;
      } else {
        routeEl.hidden = true;
      }
    }
    if (tipEl) {
      if (preset) {
        tipEl.textContent = preset.tip;
      } else if (dyor) {
        tipEl.textContent = "인사이트 & DYOR: 스왑 전 아래 익스플로러와 차트에서 정확한 컨트랙트 주소·온체인 유동성·슬리피지를 먼저 확인해 주세요.";
      } else {
        tipEl.textContent = DEFAULT_ASSET_TIP;
      }
    }
    var anyLink = false;
    if (expLink) {
      if (dyor && dyor.explorer) {
        expLink.href = dyor.explorer;
        expLink.textContent = dyor.explorerLabel;
        expLink.hidden = false;
        anyLink = true;
      } else {
        expLink.hidden = true;
      }
    }
    if (chartLink) {
      if (dyor && dyor.chart) {
        chartLink.href = dyor.chart;
        chartLink.textContent = "차트 · 유동성";
        chartLink.hidden = false;
        anyLink = true;
      } else {
        chartLink.hidden = true;
      }
    }
    if (resLink) {
      if (preset && preset.researchUrl) {
        resLink.href = preset.researchUrl;
        resLink.textContent = preset.researchLabel || "공식 · 리서치";
        resLink.hidden = false;
        anyLink = true;
      } else {
        resLink.hidden = true;
      }
    }
    if (linksWrap) linksWrap.hidden = !anyLink;
    if (noteEl) noteEl.hidden = !anyLink;
    loadAssetNews(activeKey, toChain, toAddr);
  }

  function applyAssetPreset(key) {
    var cleanKey = String(key || "").trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(ASSET_PRESETS, cleanKey)) return;
    var spec = ASSET_PRESETS[cleanKey];
    var fallbackAmt = spec.defaultAmount || "5";
    var amt = String(amountOverride || fallbackAmt);
    if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,18})?$/.test(amt) || amt === "0.01" || amt === "0.05" || amt === "0.1" || amt === "0.005") {
      amt = fallbackAmt;
    }
    var params = new URLSearchParams();
    params.set("fromChain", spec.fromChain);
    params.set("fromToken", "USDC");
    params.set("toChain", spec.toChain);
    params.set("toToken", spec.toToken);
    params.set("amount", amt);
    trackFunnel("asset_select", {
      asset: cleanKey,
      chain: spec.toChain === "solana-mainnet-beta" ? "solana" : "base"
    });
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
      phantom: "phantom://browse/" + encodeURIComponent(u) + "?ref=" + ref,
      solflare: "solflare://ul/v1/browse/" + encodeURIComponent(u) + "?ref=" + ref,
      bitget: "bitkeep://bkconnect?action=dapp&url=" + encodeURIComponent(u),
      coinbase: "cbwallet://dapp?url=" + encodeURIComponent(u)
    };
  }

  function httpsLinks(u) {
    var ref = encodeURIComponent((window.location && window.location.origin) || "https://squidkorea.netlify.app");
    return {
      metamask: "https://metamask.app.link/dapp/" + pathOnly(u),
      trust: "https://link.trustwallet.com/open_url?coin_id=60&url=" + encodeURIComponent(u),
      okx: "https://web3.okx.com/download?deeplink=" + encodeURIComponent("okx://wallet/dapp/url?dappUrl=" + encodeURIComponent(u)),
      phantom: "https://phantom.app/ul/browse/" + encodeURIComponent(u) + "?ref=" + ref,
      solflare: "https://solflare.com/ul/v1/browse/" + encodeURIComponent(u) + "?ref=" + ref,
      bitget: "https://bkcode.vip?action=dapp&url=" + encodeURIComponent(u),
      coinbase: "https://go.cb-w.com/dapp?cb_url=" + encodeURIComponent(u),
      browser: u
    };
  }

  function openTelegramBotLink(url) {
    if (!url) return;
    var tg = getTg();
    if (tg && typeof tg.openTelegramLink === "function" && /^https:\/\/t\.me\//i.test(url)) {
      try {
        tg.openTelegramLink(url);
        return;
      } catch (e0) {}
    }
    openHttps(url);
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
    trackFunnel("wallet_tap", { wallet: kind });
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
    trackFunnel("wallet_tap", { wallet: kind });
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
      okx: "https://www.okx.com/download?deeplink=" + encodeURIComponent("okx://main/wc?uri=" + enc),
      rainbow: "https://rnbwapp.com/wc?uri=" + enc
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

  function swapUrlWithAutoConnect() {
    var base = swapUrl();
    if (/[?&]autoconnect=1\b/.test(base)) return base;
    return base + (base.indexOf("?") === -1 ? "?" : "&") + "autoconnect=1";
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
      + '<h2 id="coineasy-wc-title">텔레그램 WalletConnect 지갑 연결</h2>'
      + '<p id="coineasy-wc-desc">아래 보유한 지갑 버튼을 누르면 지갑 앱이 열리고 연결 승인 창이 뜹니다. 승인한 뒤 텔레그램으로 돌아와 주세요. (PC는 아래 QR 스캔)</p>'
      + '<div class="wallet-links" id="coineasy-wc-sol-tip" hidden>'
      + '<button type="button" class="pill pill-primary" data-open="phantom" data-wallet-browser="1">Phantom 앱에서 바로 열기</button>'
      + '<button type="button" class="pill pill-white" data-open="okx" data-wallet-browser="1">OKX 지갑 앱에서 열기</button>'
      + '<button type="button" class="pill pill-white" data-open="solflare" data-wallet-browser="1">Solflare 앱에서 열기</button>'
      + "</div>"
      + '<div class="wallet-links" id="coineasy-wc-direct-evm" hidden>'
      + '<button type="button" class="pill pill-primary" data-open="okx" data-wallet-browser="1">OKX 앱에서 바로 연결</button>'
      + '<button type="button" class="pill pill-white" data-open="metamask" data-wallet-browser="1">MetaMask 앱에서 연결</button>'
      + '<button type="button" class="pill pill-white" data-open="trust" data-wallet-browser="1">Trust 앱에서 연결</button>'
      + '<button type="button" class="pill pill-white" data-open="coinbase" data-wallet-browser="1">Coinbase 앱에서 연결</button>'
      + "</div>"
      + '<div class="wallet-links" id="coineasy-wc-uri-actions">'
      + '<button type="button" class="pill pill-primary" data-wc="okx">OKX로 연결</button>'
      + '<button type="button" class="pill pill-white" data-wc="metamask">MetaMask로 연결</button>'
      + '<button type="button" class="pill pill-white" data-wc="trust">Trust로 연결</button>'
      + '<button type="button" class="pill pill-white" data-wc="rainbow">Rainbow로 연결</button>'
      + "</div>"
      + '<div class="wallet-links">'
      + '<button type="button" class="pill pill-ghost" id="coineasy-wc-copy-btn" data-wc-copy>URI 복사</button>'
      + '<button type="button" class="pill pill-ghost" data-wc-close>닫기</button>'
      + "</div>"
      + '<div class="wc-qr" id="coineasy-wc-qr" aria-hidden="false"></div>'
      + '<input id="coineasy-wc-uri" class="wc-uri" readonly value="">';
    var anchor = document.getElementById("wallet-wc-secondary") || document.getElementById("wallet-help");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(section, anchor);
    else if (document.body) document.body.appendChild(section);
    wcPanel = section;
    return wcPanel;
  }

  function showDirectWalletPanel() {
    wcCurrentUri = "";
    var panel = ensureWcPanel();
    if (!panel) return;
    var wasHidden = !!panel.hidden;
    panel.hidden = false;
    if (wasHidden) {
      trackFunnel("wc_sheet", { wallet: "direct_sheet" }, true);
    }
    var sol = isSolanaSwap();
    var titleEl = document.getElementById("coineasy-wc-title");
    var descEl = document.getElementById("coineasy-wc-desc");
    var solTip = document.getElementById("coineasy-wc-sol-tip");
    var directEvm = document.getElementById("coineasy-wc-direct-evm");
    var uriActions = document.getElementById("coineasy-wc-uri-actions");
    var copyBtn = document.getElementById("coineasy-wc-copy-btn");
    if (titleEl) {
      titleEl.textContent = sol ? "솔라나 지갑 원탭 연결" : "지갑 앱 원탭 · QR 연결";
    }
    if (descEl) {
      descEl.textContent = sol
        ? "아래 보유한 지갑 버튼을 누르면 선택한 종목·수량이 그대로 채워진 채 지갑 앱에서 자동 연결됩니다. (PC는 스마트폰 카메라·지갑 앱으로 아래 QR 스캔)"
        : "아래 보유한 지갑 버튼을 누르면 선택한 종목·수량이 그대로 채워진 채 지갑 앱에서 자동 연결됩니다. (PC는 스마트폰 지갑·카메라로 아래 QR 스캔)";
    }
    if (solTip) solTip.hidden = !sol;
    if (directEvm) directEvm.hidden = sol;
    if (uriActions) uriActions.hidden = true;
    if (copyBtn) copyBtn.textContent = "스왑 링크 복사";
    var directUrl = swapUrlWithAutoConnect();
    var input = document.getElementById("coineasy-wc-uri");
    if (input) input.value = directUrl;
    renderWcQr(document.getElementById("coineasy-wc-qr"), directUrl);
    try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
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
    var wasHidden = !!panel.hidden;
    panel.hidden = false;
    if (wasHidden) {
      trackFunnel("wc_sheet", { wallet: "wc_qr" }, true);
    }
    var titleEl = document.getElementById("coineasy-wc-title");
    var solTip = document.getElementById("coineasy-wc-sol-tip");
    var directEvm = document.getElementById("coineasy-wc-direct-evm");
    var uriActions = document.getElementById("coineasy-wc-uri-actions");
    var copyBtn = document.getElementById("coineasy-wc-copy-btn");
    var descEl = document.getElementById("coineasy-wc-desc");
    var sol = isSolanaSwap();
    if (titleEl) titleEl.textContent = "텔레그램 WalletConnect 지갑 연결";
    if (solTip) solTip.hidden = !sol;
    if (directEvm) directEvm.hidden = true;
    if (uriActions) uriActions.hidden = false;
    if (copyBtn) copyBtn.textContent = "URI 복사";
    if (descEl) {
      descEl.textContent = sol
        ? "솔라나 토큰은 WalletConnect 대신 지갑 앱에서 열어야 연결됩니다. 위 Phantom 또는 OKX 앱에서 바로 열기를 눌러 주세요."
        : "아래 보유한 지갑 버튼을 누르면 지갑 앱이 열리고 연결 승인 창이 뜹니다. 승인한 뒤 텔레그램으로 돌아와 주세요. (PC는 아래 QR 스캔)";
    }
    var input = document.getElementById("coineasy-wc-uri");
    if (input) input.value = wcUri;
    renderWcQr(document.getElementById("coineasy-wc-qr"), wcUri);
    try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
  }

  function hideWcPanel() {
    if (wcCurrentUri) wcDismissedUri = wcCurrentUri;
    if (wcPanel) wcPanel.hidden = true;
  }

  window.__coineasyOnWcUri = function (uri) {
    if (inTelegram() && uri) {
      showWcPanel(uri, true);
    }
  };

  window.__coineasyOnWalletConnected = function (info) {
    connectedInfo = info || null;
    if (connectedInfo && connectedInfo.address) {
      hideWcPanel();
      trackFunnel("wallet_connected", {
        wallet: detectedWalletKind(),
        chain: connectedInfo.solana ? "solana" : "evm"
      }, true);
    }
    applyWalletLayout();
  };

  if (inTelegram()) {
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
  }

  var B64URL_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  var EVM_TX_RE = /^0x[0-9a-fA-F]{64}$/;
  var SOL_SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{64,96}$/;
  var VERIFY_DETECTED_LABEL = "✅ 방금 한 스왑 감지됨 · 원탭으로 +150 XP & 출금 해금";
  var detectedSwapTx = "";
  var detectedVerifyUrl = "";
  var pendingSolTxPromise = null;
  var postSwapModalDismissedTx = "";

  function encodeEvmTxStartParam(txHash) {
    var clean = String(txHash || "").trim();
    if (!EVM_TX_RE.test(clean)) return "";
    var hex = clean.slice(2).toLowerCase();
    var bytes = [];
    for (var i = 0; i < 64; i += 2) {
      bytes.push(parseInt(hex.slice(i, i + 2), 16));
    }
    var out = "";
    for (var j = 0; j < 32; j += 3) {
      var b0 = bytes[j];
      var b1 = j + 1 < 32 ? bytes[j + 1] : 0;
      var b2 = j + 2 < 32 ? bytes[j + 2] : 0;
      out += B64URL_CHARS[b0 >> 2];
      out += B64URL_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
      if (j + 1 < 32) {
        out += B64URL_CHARS[((b1 & 15) << 2) | (b2 >> 6)];
      }
      if (j + 2 < 32) {
        out += B64URL_CHARS[b2 & 63];
      }
    }
    return "vtxe_" + out;
  }

  function showPostSwapModal(url) {
    var modal = document.getElementById("post-swap-modal");
    var mBtn = document.getElementById("btn-modal-verify");
    if (mBtn && url) {
      mBtn.href = url;
      if (typeof mBtn.setAttribute === "function") {
        mBtn.setAttribute("data-tg-bot", url);
      }
    }
    if (!modal || (detectedSwapTx && postSwapModalDismissedTx === detectedSwapTx)) return;
    modal.hidden = false;
  }

  function setVerifyButtonTarget(url, detected) {
    var btn = document.getElementById("btn-bot-verify");
    if (btn) {
      if (url) {
        btn.href = url;
        if (typeof btn.setAttribute === "function") {
          btn.setAttribute("data-tg-bot", url);
        }
      }
      if (detected) {
        btn.textContent = VERIFY_DETECTED_LABEL;
      }
    }
    if (detected) {
      showPostSwapModal(url || "https://t.me/Squid_quiz_bot?start=verify");
    }
  }

  function registerSolanaTxRef(sig) {
    if (typeof window.fetch !== "function") return null;
    var endpoint = newsEndpointBase() + "/api/funnel";
    try {
      var p = window.fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "txref", tx: sig }),
        keepalive: true
      }).then(function (resp) {
        if (!resp || !resp.ok || typeof resp.json !== "function") return "";
        return resp.json();
      }).then(function (data) {
        var ref = data && data.ok && data.ref ? String(data.ref).trim().toLowerCase() : "";
        if (/^[0-9a-f]{12}$/.test(ref) && detectedSwapTx === sig) {
          detectedVerifyUrl = "https://t.me/Squid_quiz_bot?start=vtxs_" + ref;
          setVerifyButtonTarget(detectedVerifyUrl, true);
          return detectedVerifyUrl;
        }
        return "";
      }).catch(function () {
        return "";
      });
      pendingSolTxPromise = p.then(function (res) {
        if (pendingSolTxPromise === p) pendingSolTxPromise = null;
        return res;
      });
      return pendingSolTxPromise;
    } catch (e) {
      return null;
    }
  }

  function onDetectedSwapTx(txId, authoritative) {
    var clean = String(txId || "").trim();
    var isEvm = EVM_TX_RE.test(clean);
    var isSol = !isEvm && SOL_SIG_RE.test(clean);
    if (!isEvm && !isSol) return "";
    if (detectedSwapTx) {
      if (!authoritative) return detectedVerifyUrl;
      if (detectedSwapTx.toLowerCase() === clean.toLowerCase() && isEvm) return detectedVerifyUrl;
      if (detectedSwapTx === clean && isSol) return detectedVerifyUrl;
    }
    detectedSwapTx = clean;
    detectedVerifyUrl = "";
    pendingSolTxPromise = null;
    if (isEvm) {
      var param = encodeEvmTxStartParam(clean);
      if (param) {
        detectedVerifyUrl = "https://t.me/Squid_quiz_bot?start=" + param;
        setVerifyButtonTarget(detectedVerifyUrl, true);
      }
      return detectedVerifyUrl;
    }
    setVerifyButtonTarget("", true);
    registerSolanaTxRef(clean);
    return "";
  }

  function inspectNetworkUrlForSwapTx(rawUrl) {
    if (!rawUrl) return;
    var s = String(rawUrl);
    if (s.indexOf("/v2/status") === -1) return;
    try {
      var parsed = new URL(s, "https://v2.api.squidrouter.com");
      if (!/\/v2\/status\/?$/i.test(parsed.pathname)) return;
      var tx = (parsed.searchParams.get("transactionId") || parsed.searchParams.get("txHash") || "").trim();
      if (tx) onDetectedSwapTx(tx, true);
    } catch (e) {}
  }

  var seenDomTxHashes = {};
  function harvestSwapTxFromDom() {
    var root = document.getElementById("squid-root");
    if (!root || typeof root.querySelectorAll !== "function") return;
    var anchors = [];
    try { anchors = root.querySelectorAll("a[href]"); } catch (e) {}
    for (var i = 0; i < anchors.length; i++) {
      var href = anchors[i].href || (anchors[i].getAttribute && anchors[i].getAttribute("href")) || "";
      var m = String(href).match(/\/(?:tx|gmp)\/(0x[0-9a-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{64,96})(?:[/?#]|$)/);
      if (m && m[1] && !seenDomTxHashes[m[1]]) {
        seenDomTxHashes[m[1]] = true;
        onDetectedSwapTx(m[1], true);
        return;
      }
    }
  }

  function wrapFetchFn(fn) {
    if (typeof fn !== "function" || fn.__coineasyWrapped) return fn;
    var wrapped = function (input) {
      try {
        var reqUrl = typeof input === "string" ? input : (input && input.url ? String(input.url) : "");
        inspectNetworkUrlForSwapTx(reqUrl);
      } catch (e) {}
      return fn.apply(this, arguments);
    };
    wrapped.__coineasyWrapped = true;
    return wrapped;
  }

  try {
    var _rawFetch = typeof window.fetch === "function" ? wrapFetchFn(window.fetch) : window.fetch;
    Object.defineProperty(window, "fetch", {
      configurable: true,
      enumerable: true,
      get: function () { return _rawFetch; },
      set: function (next) { _rawFetch = wrapFetchFn(next); }
    });
  } catch (eFetch) {
    if (typeof window.fetch === "function") {
      window.fetch = wrapFetchFn(window.fetch);
    }
  }

  if (window.XMLHttpRequest && window.XMLHttpRequest.prototype && typeof window.XMLHttpRequest.prototype.open === "function") {
    var origXhrOpen = window.XMLHttpRequest.prototype.open;
    if (!origXhrOpen.__coineasyWrapped) {
      var wrappedXhrOpen = function (method, url) {
        try { inspectNetworkUrlForSwapTx(url); } catch (eXhr) {}
        return origXhrOpen.apply(this, arguments);
      };
      wrappedXhrOpen.__coineasyWrapped = true;
      window.XMLHttpRequest.prototype.open = wrappedXhrOpen;
    }
  }

  // ERC-20 approve(address,uint256) = 0x095ea7b3, increaseAllowance(address,uint256) = 0x39509351.
  // First-time token swaps fire an approval tx right before the actual swap tx; ignoring approval
  // selectors prevents #post-swap-modal from popping prematurely or locking onto the approve hash.
  function isErc20ApprovalCalldata(txParam) {
    if (!txParam || typeof txParam !== "object") return false;
    var raw = String(txParam.data || txParam.input || "").trim();
    return /^0x(?:095ea7b3|39509351)(?:[0-9a-fA-F]{8,})?$/i.test(raw);
  }

  function wrapProviderTxCapture(provider) {
    if (!provider || typeof provider.request !== "function" || provider.__coineasyTxWrapped) return;
    // Leave pure MetaMask EIP-1193 provider.request 100% untampered so LavaMoat/Blockaid sees native MetaMask;
    // MetaMask swap tx hashes are still captured via useTransactionStore, /v2/status, and explorer DOM links.
    if (provider.isMetaMask && !provider.isOkxWallet && !provider.isOKExWallet && !provider.isPhantom) return;
    var origReq = provider.request;
    provider.request = function (args) {
      var method = args && typeof args === "object" ? String(args.method || "") : "";
      var txParam = args && Array.isArray(args.params) ? args.params[0] : null;
      var skipApprove = method === "eth_sendTransaction" && isErc20ApprovalCalldata(txParam);
      var res = origReq.apply(this, arguments);
      if (method === "eth_sendTransaction" && !skipApprove && res && typeof res.then === "function") {
        res.then(function (txHash) {
          if (typeof txHash === "string" && EVM_TX_RE.test(txHash.trim())) {
            onDetectedSwapTx(txHash.trim(), true);
          }
        }).catch(function () {});
      }
      return res;
    };
    provider.__coineasyTxWrapped = true;
  }

  function wrapSolanaProviderTxCapture(solProvider) {
    if (!solProvider || typeof solProvider.signAndSendTransaction !== "function" || solProvider.__coineasySolTxWrapped) return;
    var origSend = solProvider.signAndSendTransaction;
    solProvider.signAndSendTransaction = function () {
      var res = origSend.apply(this, arguments);
      if (res && typeof res.then === "function") {
        res.then(function (out) {
          var sig = typeof out === "string" ? out : (out && out.signature ? String(out.signature) : "");
          if (sig && SOL_SIG_RE.test(sig.trim())) {
            onDetectedSwapTx(sig.trim(), true);
          }
        }).catch(function () {});
      }
      return res;
    };
    solProvider.__coineasySolTxWrapped = true;
  }

  function installWalletTxCaptures() {
    try {
      if (window.ethereum) wrapProviderTxCapture(window.ethereum);
      if (window.okxwallet) wrapProviderTxCapture(window.okxwallet);
      if (window.phantom && window.phantom.ethereum) wrapProviderTxCapture(window.phantom.ethereum);
      if (window.solana) wrapSolanaProviderTxCapture(window.solana);
      if (window.phantom && window.phantom.solana) wrapSolanaProviderTxCapture(window.phantom.solana);
      if (window.solflare) wrapSolanaProviderTxCapture(window.solflare);
    } catch (eProv) {}
  }

  installWalletTxCaptures();

  window.__coineasyEncodeEvmTxStart = encodeEvmTxStartParam;
  window.__coineasyOnSwapTx = onDetectedSwapTx;

  document.addEventListener("click", function (event) {
    var squidIncTarget = event.target && event.target.closest ? event.target.closest("[data-squid-inc]") : null;
    if (squidIncTarget && squidIncTarget.hasAttribute && squidIncTarget.hasAttribute("data-squid-inc")) {
      var incHref = squidIncTarget.href || "https://www.squid.inc/";
      event.preventDefault();
      trackFunnel("squid_inc_click", {
        wallet: detectedWalletKind()
      });
      openHttps(incHref);
      return;
    }
    var botTarget = event.target && event.target.closest ? event.target.closest("[data-tg-bot]") : null;
    if (botTarget && botTarget.hasAttribute && botTarget.hasAttribute("data-tg-bot")) {
      var isVerifyBtn = botTarget.getAttribute("data-bot-action") === "verify";
      var botHref = (isVerifyBtn && detectedVerifyUrl) || botTarget.getAttribute("data-tg-bot") || botTarget.href || "";
      if (botHref || (isVerifyBtn && pendingSolTxPromise)) {
        event.preventDefault();
        if (isVerifyBtn) {
          trackFunnel("verify_tap", { wallet: detectedWalletKind() });
          if (!detectedVerifyUrl && pendingSolTxPromise) {
            pendingSolTxPromise.then(function (resolvedUrl) {
              openTelegramBotLink(resolvedUrl || botHref || "https://t.me/Squid_quiz_bot?start=verify");
            });
            return;
          }
        }
        openTelegramBotLink(botHref);
        return;
      }
    }
    var openSheetTarget = event.target && event.target.closest ? event.target.closest("[data-open-wc-sheet]") : null;
    if (openSheetTarget && openSheetTarget.hasAttribute && openSheetTarget.hasAttribute("data-open-wc-sheet")) {
      event.preventDefault();
      showDirectWalletPanel();
      return;
    }
    var wcTarget = event.target && event.target.closest ? event.target.closest("[data-wc],[data-wc-copy],[data-wc-close]") : null;
    if (wcTarget) {
      if (wcTarget.hasAttribute("data-wc-close")) {
        event.preventDefault();
        hideWcPanel();
        return;
      }
      if (wcTarget.hasAttribute("data-wc-copy")) {
        var copyVal = wcCurrentUri || swapUrlWithAutoConnect();
        var restoreLabel = wcCurrentUri ? "URI 복사" : "스왑 링크 복사";
        event.preventDefault();
        copyText(copyVal);
        wcTarget.textContent = "복사 완료 ✓";
        try {
          window.setTimeout(function () { wcTarget.textContent = restoreLabel; }, 1800);
        } catch (e) {}
        return;
      }
      if (wcCurrentUri) {
        var wcKind = wcTarget.getAttribute("data-wc");
        var links = wcUniversalLinks(wcCurrentUri);
        if (wcKind && links[wcKind]) {
          event.preventDefault();
          trackFunnel("wallet_tap", { wallet: wcKind });
          openHttps(links[wcKind]);
          return;
        }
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
    if (
      kind === "metamask" ||
      kind === "trust" ||
      kind === "okx" ||
      kind === "phantom" ||
      kind === "solflare" ||
      kind === "bitget" ||
      kind === "coinbase" ||
      kind === "browser"
    ) {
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

  if (inTelegram() && window.Element && window.Element.prototype && typeof window.Element.prototype.attachShadow === "function") {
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

  if (inTelegram() && navigator.clipboard && navigator.clipboard.writeText) {
    var originalWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = function (text) {
      if (inTelegram() && extractWcUri(text)) showWcPanel(text);
      return originalWrite(text);
    };
  }

  function ensureEmptyWalletFallback(ul, show) {
    if (!ul) return;
    var existing = ul.__coineasyEmptyEl || null;
    if (!show) {
      if (existing) existing.hidden = true;
      return;
    }
    var parent = ul.parentElement || ul.parentNode;
    if (!parent || typeof parent.appendChild !== "function") return;
    if (!existing) {
      var box = document.createElement("div");
      box.className = "coineasy-empty-wallets";
      if (box.setAttribute) box.setAttribute("data-coineasy-empty-wallets", "1");
      box.innerHTML = ""
        + '<p class="coineasy-empty-note">이 화면에 감지된 솔라나 확장 지갑이 없어요. 아래 보유 지갑을 누르면 종목·수량이 그대로 채워진 채 바로 연결됩니다.</p>'
        + '<div class="wallet-links wallet-links-primary">'
        + '<button type="button" class="pill pill-primary" data-open="phantom" data-wallet-browser="1">Phantom 앱에서 바로 연결</button>'
        + '<button type="button" class="pill pill-white" data-open="okx" data-wallet-browser="1">OKX 지갑 앱에서 연결</button>'
        + '<button type="button" class="pill pill-white" data-open="solflare" data-wallet-browser="1">Solflare 앱에서 연결</button>'
        + "</div>";
      parent.appendChild(box);
      ul.__coineasyEmptyEl = box;
      existing = box;
    }
    existing.hidden = false;
  }

  function scanWalletList() {
    var handoffMode = needsWalletAppHandoff();
    var lists = walletLists();
    for (var i = 0; i < lists.length; i++) {
      var ul = lists[i];
      var children = ul.children || [];
      var visibleCount = 0;
      for (var j = 0; j < children.length; j++) {
        var row = children[j];
        var title = row.querySelector ? row.querySelector(".tw-text-grey-300") : null;
        var name = walletName((title && title.textContent) || row.textContent);
        if (handoffMode && HIDE_WALLET_NAMES[name]) {
          if (row.style) row.style.display = "none";
          try { if (row.setAttribute) row.setAttribute("data-coineasy-hidden", "1"); } catch (e) {}
        } else {
          visibleCount++;
        }
      }
      ensureEmptyWalletFallback(ul, visibleCount === 0);
    }
  }

  document.addEventListener("click", function (event) {
    if (!event.target) return;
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
    if (name === "walletconnect" && !window.__coineasyWcProjectId) {
      if (event.preventDefault) event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      showDirectWalletPanel();
      return;
    }
    if (!needsWalletAppHandoff()) return;
    var dest = INTERCEPT_TO[name];
    if (dest || HIDE_WALLET_NAMES[name]) {
      if (event.preventDefault) event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      if (dest) openInWalletBrowser(dest);
    }
  }, true);

  if (window.MutationObserver) {
    try {
      new window.MutationObserver(function () { scanWalletList(); harvestWcUri(document, 0); checkWcConnected(); harvestSwapTxFromDom(); }).observe(
        document.documentElement || document.body,
        { childList: true, subtree: true }
      );
    } catch (e) {}
  }
  scanWalletList();
  harvestWcUri(document, 0);

  function syncBootUi() {
    installWalletTxCaptures();
    applyWalletLayout();
    syncAssetPresets();
    syncAmountPresets();
    var closeBtn = document.getElementById("btn-post-swap-close");
    if (closeBtn && !closeBtn.__ceBound) {
      closeBtn.__ceBound = true;
      closeBtn.addEventListener("click", function () {
        var modal = document.getElementById("post-swap-modal");
        if (modal) modal.hidden = true;
        postSwapModalDismissedTx = detectedSwapTx || "dismissed";
      });
    }
    if (window.__coineasyBoot) {
      trackFunnel("open", null, true);
    }
  }

  syncBootUi();
  try { document.addEventListener("DOMContentLoaded", syncBootUi); } catch (e) {}
  try { window.addEventListener("load", syncBootUi); } catch (e) {}
  try { window.addEventListener("resize", applyWalletLayout); } catch (e) {}
  try { window.addEventListener("orientationchange", applyWalletLayout); } catch (e) {}
})();
