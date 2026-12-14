// Source for squid-mount.js (esbuild bundle of @0xsquid/widget 8.0.0,
// @0xsquid/react-hooks 10.0.0, and react 18.3.1).
//
// The widget mounts directly in index.html (no iframe). Squid's wallet code
// (WalletConnect modal and deep links) checks window.Telegram and whether it
// runs inside a frame; in a frame it could not see Telegram and tried to
// navigate the top window, which breaks wallet hand-off in Telegram.
//
// index.html sets window.__coineasyBoot before this script runs. This file
// never contains the integrator id.
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { SquidWidget } from "@0xsquid/widget";
import { useTransactionStore, useWalletStore } from "@0xsquid/react-hooks";
import { ModalCtrl, OptionsCtrl } from "@walletconnect/modal-core";

var BOOT_KEY = "coineasy-squid-boot";
var STORE_KEY = "squid.wallet.store";

function parseBoot(value) {
  try {
    var parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!parsed || typeof parsed !== "object" || !parsed.config) return null;
    return parsed;
  } catch (err) {
    return null;
  }
}

function readBoot() {
  var boot = parseBoot(window.__coineasyBoot);
  if (boot) return boot;
  try {
    return parseBoot(sessionStorage.getItem(BOOT_KEY));
  } catch (err) {
    return null;
  }
}

function setAmount(value) {
  var clean = String(value || "").trim();
  if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,18})?$/.test(clean) || !/[1-9]/.test(clean)) return false;
  useTransactionStore.setState({ fromPrice: clean });
  return true;
}

window.__coineasySetAmount = setAmount;

function inTelegramWebApp() {
  var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  return !!(tg && tg.platform && tg.platform !== "unknown");
}

function detectInjectedConnectorIds() {
  var evm = "";
  var solana = "";
  if (window.okxwallet) {
    evm = "okx";
    if (window.okxwallet.solana) solana = "okx";
  }
  if (!solana && ((window.phantom && window.phantom.solana) || (window.solana && window.solana.isPhantom))) {
    solana = "phantom";
  }
  if (!solana && window.backpack) {
    solana = "backpack";
  }
  if (!evm && window.ethereum) {
    if (window.ethereum.isTrust || window.ethereum.isTrustWallet) evm = "trustwallet";
    else if (window.ethereum.isBitKeep || window.ethereum.isBitget) evm = "bitget";
    else if (window.ethereum.isCoinbaseWallet) evm = "coinbase";
    else if (window.ethereum.isRabby) evm = "rabby";
    else if (window.ethereum.isMetaMask) evm = "metamask";
    else evm = "injected";
  }
  return { evm: evm, solana: solana };
}

function seedRecentWalletStore(ids) {
  if (!ids.evm && !ids.solana) return;
  try {
    var raw = localStorage.getItem(STORE_KEY);
    var parsed = raw ? JSON.parse(raw) : null;
    var recent = (parsed && parsed.state && parsed.state.recentConnectorIds) || {};
    var changed = false;
    if (ids.evm && !recent.evm) {
      recent.evm = ids.evm;
      changed = true;
    }
    if (ids.solana && !recent.solana) {
      recent.solana = ids.solana;
      changed = true;
    }
    if (changed) {
      localStorage.setItem(STORE_KEY, JSON.stringify({ state: { recentConnectorIds: recent }, version: 0 }));
      useWalletStore.setState({ recentConnectorIds: recent });
    }
  } catch (err) {}
}

async function prepareWalletBrowserAutoConnect(config) {
  if (inTelegramWebApp()) return;
  var ids = detectInjectedConnectorIds();
  if (!ids.evm && !ids.solana) return;

  var init = (config && config.initialAssets) || {};
  var fromChain = init.from && init.from.chainId ? String(init.from.chainId) : "";
  var toChain = init.to && init.to.chainId ? String(init.to.chainId) : "";
  var needsSolana = fromChain === "solana-mainnet-beta" || toChain === "solana-mainnet-beta";
  var needsEvm = (fromChain && fromChain !== "solana-mainnet-beta") || (toChain && toChain !== "solana-mainnet-beta") || (!fromChain && !toChain);

  // Only auto-prompt inside mobile / wallet in-app browsers so desktop Chrome doesn't pop unprompted modals unless ?autoconnect=1
  var isMobileViewport = false;
  try {
    isMobileViewport = !!(window.matchMedia && window.matchMedia("(max-width: 768px)").matches);
  } catch (e) {}
  var wantsAuto = isMobileViewport || /[?&]autoconnect=1\b/.test(window.location.search || "");
  if (!wantsAuto) return;

  if (needsSolana && ids.solana) {
    var solProvider = (window.okxwallet && window.okxwallet.solana) || (window.phantom && window.phantom.solana) || window.solana;
    if (solProvider && typeof solProvider.connect === "function" && !solProvider.isConnected) {
      try {
        await Promise.race([
          solProvider.connect(),
          new Promise(function (resolve) { setTimeout(resolve, 6000); })
        ]);
      } catch (e) {}
    }
  }
  if (needsEvm && ids.evm && window.ethereum && typeof window.ethereum.request === "function") {
    try {
      var accts = await window.ethereum.request({ method: "eth_accounts" });
      if (!Array.isArray(accts) || accts.length === 0) {
        await Promise.race([
          window.ethereum.request({ method: "eth_requestAccounts" }),
          new Promise(function (resolve) { setTimeout(resolve, 6000); })
        ]);
      }
    } catch (e2) {}
  }
  seedRecentWalletStore(ids);
}

// Bridge WalletConnect URI immediately (even on mobile before QR tab is clicked)
var lastEmittedUri = "";
try {
  if (OptionsCtrl && typeof OptionsCtrl.subscribe === "function") {
    OptionsCtrl.subscribe(function (state) {
      var uri = state && state.walletConnectUri ? String(state.walletConnectUri) : "";
      if (uri && uri !== lastEmittedUri) {
        lastEmittedUri = uri;
        if (typeof window.__coineasyOnWcUri === "function") {
          try { window.__coineasyOnWcUri(uri); } catch (e) {}
        }
      }
    });
  }
} catch (err) {}

// Bridge live connection state to page.js so overlays & onboarding banners update immediately
try {
  if (useWalletStore && typeof useWalletStore.subscribe === "function") {
    useWalletStore.subscribe(function (state) {
      var byType = (state && state.connectedWalletsByChainType) || {};
      var evmAddr = byType.evm && byType.evm.address ? String(byType.evm.address) : "";
      var solAddr = byType.solana && byType.solana.address ? String(byType.solana.address) : "";
      var anyAddr = evmAddr || solAddr;
      if (anyAddr) {
        try { if (ModalCtrl && typeof ModalCtrl.close === "function") ModalCtrl.close(); } catch (e) {}
      }
      if (typeof window.__coineasyOnWalletConnected === "function") {
        try {
          window.__coineasyOnWalletConnected(anyAddr ? { evm: evmAddr, solana: solAddr, address: anyAddr } : null);
        } catch (e2) {}
      }
    });
  }
} catch (err2) {}

// Bridge same-chain & cross-chain swap tx hashes from Squid transaction store
try {
  if (useTransactionStore && typeof useTransactionStore.subscribe === "function") {
    var lastStoreTx = "";
    useTransactionStore.subscribe(function (state) {
      if (!state || typeof window.__coineasyOnSwapTx !== "function") return;
      var txObj = state.transaction || state.currentTransaction || state.lastTransaction || null;
      var candidates = [
        state.txHash,
        state.sourceTxHash,
        state.transactionId,
        txObj && txObj.txHash,
        txObj && txObj.sourceTxHash,
        txObj && txObj.transactionId,
        txObj && txObj.hash
      ];
      for (var i = 0; i < candidates.length; i++) {
        var cand = typeof candidates[i] === "string" ? candidates[i].trim() : "";
        if (cand && cand !== lastStoreTx && (/^0x[0-9a-fA-F]{64}$/.test(cand) || /^[1-9A-HJ-NP-Za-km-z]{64,96}$/.test(cand))) {
          lastStoreTx = cand;
          try { window.__coineasyOnSwapTx(cand, false); } catch (e3) {}
          break;
        }
      }
    });
  }
} catch (err3) {}

async function bootWidget() {
  var boot = readBoot();
  var root = document.getElementById("squid-root");
  if (root && boot) {
    if (!inTelegramWebApp() && (window.ethereum || window.solana || (window.phantom && window.phantom.solana) || window.okxwallet)) {
      root.textContent = "지갑 자동 연결을 확인하고 있어요…";
    }
    await prepareWalletBrowserAutoConnect(boot.config);
    root.textContent = "";
    if (boot.amount) {
      setAmount(boot.amount);
    }
    createRoot(root).render(createElement(SquidWidget, { config: boot.config }));
    document.documentElement.setAttribute("data-squid-mounted", "1");
  } else if (root) {
    root.textContent = "스왑 화면을 불러오지 못했어요. 앱을 닫고 다시 열어 주세요.";
  }
}

bootWidget();
