(function (root) {
  // Chain names or numeric chain ids, and token symbols or addresses.
  // A value is used only when it matches this allowlist. Config always receives
  // these entries, never the raw query string.
  var CHAINS = {
    ethereum: "1",
    arbitrum: "42161",
    base: "8453",
    optimism: "10",
    polygon: "137",
    bnb: "56",
    bsc: "56",
    solana: "solana-mainnet-beta",
    sol: "solana-mainnet-beta",
    "solana-mainnet-beta": "solana-mainnet-beta"
  };

  var ALLOWED_CHAIN_IDS = {};
  for (var chainName in CHAINS) {
    if (Object.prototype.hasOwnProperty.call(CHAINS, chainName)) {
      ALLOWED_CHAIN_IDS[CHAINS[chainName]] = CHAINS[chainName];
    }
  }

  var NATIVE_ETH = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
  var SOLANA_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

  var TOKEN_ADDRESSES = {
    eth: {
      "1": NATIVE_ETH,
      "42161": NATIVE_ETH,
      "8453": NATIVE_ETH,
      "10": NATIVE_ETH,
      // Polygon's native asset is POL. Squid lists ETH on Polygon as WETH.
      "137": "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619"
    },
    bnb: {
      "56": NATIVE_ETH
    },
    sol: {
      "solana-mainnet-beta": NATIVE_ETH
    },
    usdc: {
      "1": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      "42161": "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
      "8453": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      "10": "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
      "137": "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
      "56": "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
      "solana-mainnet-beta": SOLANA_USDC
    }
  };

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  var USDC_CHAIN_BY_ADDRESS = {};
  for (var usdcChain in TOKEN_ADDRESSES.usdc) {
    if (hasOwn(TOKEN_ADDRESSES.usdc, usdcChain)) {
      USDC_CHAIN_BY_ADDRESS[TOKEN_ADDRESSES.usdc[usdcChain].toLowerCase()] = usdcChain;
    }
  }

  var COSMOS_BARE_CHAINS = {
    celestia: true,
    kava: true,
    kichain: true,
    neutron: true,
    nyx: true,
    regen: true,
    sei: true,
    sommelier: true,
    terra: true,
    thorchain: true
  };

  var CHAIN_KEYS = ["fromChain", "from_chain"];
  var TO_CHAIN_KEYS = ["toChain", "to_chain"];
  var TOKEN_KEYS = ["fromToken", "from_token"];
  var TO_TOKEN_KEYS = ["toToken", "to_token"];
  // The easyfarm quote button uses `amount` (human units, e.g. 12.5).
  // fromAmount / from_amount match Squid's route field name for the same value.
  var AMOUNT_KEYS = ["amount", "fromAmount", "from_amount"];
  var ASSET_KEYS = ["asset"];
  var START_KEYS = ["tgWebAppStartParam", "startapp"];

  var ASSET_SHORTCUTS = {
    base_arb: { fromChain: "8453", fromToken: "usdc", toChain: "42161", toToken: "usdc", amount: "2" },
    bnb_base: { fromChain: "56", fromToken: "usdc", toChain: "8453", toToken: "usdc", amount: "5" },
    bnb_virtual: { fromChain: "56", fromToken: "usdc", toChain: "8453", toToken: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b", amount: "5" },
    base_ant: { fromChain: "8453", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe", amount: "5" },
    base_nvdax: { fromChain: "8453", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", amount: "5" },
    ant: { fromChain: "solana-mainnet-beta", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe", amount: "5" },
    nvdax: { fromChain: "solana-mainnet-beta", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", amount: "5" },
    tslax: { fromChain: "solana-mainnet-beta", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB", amount: "5" },
    spyx: { fromChain: "solana-mainnet-beta", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W", amount: "5" },
    openai: { fromChain: "solana-mainnet-beta", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "PreweJYECqtQwBtpxHL171nL2K6umo692gTm7Q3rpgF", amount: "5" },
    spcxc: { fromChain: "8453", fromToken: "usdc", toChain: "8453", toToken: "0xb2000000000000000000007b9fcbd005511acbd5", amount: "5" },
    vvv: { fromChain: "8453", fromToken: "usdc", toChain: "8453", toToken: "0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf", amount: "5" },
    pengu: { fromChain: "solana-mainnet-beta", fromToken: "usdc", toChain: "solana-mainnet-beta", toToken: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv", amount: "5" },
    virtual: { fromChain: "8453", fromToken: "usdc", toChain: "8453", toToken: "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b", amount: "5" },
    zora: { fromChain: "8453", fromToken: "usdc", toChain: "8453", toToken: "0x1111111111166b7fe7bd91427724b487980afc69", amount: "5" }
  };

  function firstRaw(params, names) {
    for (var i = 0; i < names.length; i++) {
      var value = params.get(names[i]);
      if (value != null && String(value).trim() !== "") {
        return String(value).trim();
      }
    }
    return "";
  }

  function pick(primary, fallback, names, lower) {
    var value = firstRaw(primary, names) || firstRaw(fallback, names);
    if (!value) return "";
    return lower ? value.toLowerCase() : value;
  }

  function decodeBase64Url(value) {
    if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length < 4) return "";
    var padded = value.replace(/-/g, "+").replace(/_/g, "/");
    while (padded.length % 4) padded += "=";
    try {
      var binary = atob(padded);
      if (/[\u0000-\u0008\u000e-\u001f]/.test(binary)) return "";
      return binary;
    } catch (err) {
      return "";
    }
  }

  function searchFromDecoded(decoded) {
    var text = String(decoded || "").trim();
    if (!text) return "";
    if (text.charAt(0) === "?") text = text.slice(1);
    if (text.charAt(0) !== "{") return text.indexOf("=") === -1 ? "" : text;
    try {
      var obj = JSON.parse(text);
      if (!obj || typeof obj !== "object") return "";
      var params = new URLSearchParams();
      var keys = CHAIN_KEYS.concat(TO_CHAIN_KEYS, TOKEN_KEYS, TO_TOKEN_KEYS, AMOUNT_KEYS, ASSET_KEYS);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (obj[key] != null && String(obj[key]).trim() !== "") {
          params.set(key, String(obj[key]).trim());
        }
      }
      return params.toString();
    } catch (err) {
      return "";
    }
  }

  // Compact startapp: 8453-USDC-42161-ETH-100 (dot in amount becomes p). Stays under Telegram's 64-char limit.
  var COMPACT = /^(\d{1,9})-([A-Za-z][A-Za-z0-9]{1,9})-(\d{1,9})-([A-Za-z][A-Za-z0-9]{1,9})-([0-9]+(?:p[0-9]+)?)$/;
  var COMPACT_USDC_SOURCES = { b: "8453", a: "42161", e: "1", s: "solana-mainnet-beta", n: "56" };
  var COMPACT_SOURCE_BY_CHAIN = {
    "8453": "b",
    "42161": "a",
    "1": "e",
    "56": "n",
    bnb: "n",
    bsc: "n",
    "solana-mainnet-beta": "s",
    solana: "s",
    sol: "s"
  };
  var COMPACT_EVM_LISTING = /^le-([baesn])-([1-9]\d{0,9})-([A-Za-z0-9_-]{27})-([0-9]+(?:p[0-9]+)?)$/;
  var COMPACT_SOL_LISTING = /^ls-([baesn])-(SOL|[1-9A-HJ-NP-Za-km-z]{32,44})-([0-9]+(?:p[0-9]+)?)$/;

  function decodeAddressBytesHex(b64url) {
    if (!/^[A-Za-z0-9_-]{27}$/.test(b64url)) return "";
    var padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=";
    try {
      var binary = atob(padded);
      if (binary.length !== 20) return "";
      var hex = "0x";
      for (var i = 0; i < 20; i++) {
        var byte = binary.charCodeAt(i) & 0xff;
        hex += (byte < 16 ? "0" : "") + byte.toString(16);
      }
      return hex;
    } catch (err) {
      return "";
    }
  }

  function encodeAddressBytesBase64Url(address) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(address) || /^0x0{40}$/i.test(address)) return "";
    var hex = address.slice(2).toLowerCase();
    var binary = "";
    for (var i = 0; i < 40; i += 2) {
      binary += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
    }
    try {
      return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (err) {
      return "";
    }
  }

  function encodeListingStartApp(fromChain, toChain, toToken, amount) {
    var fromKeyRaw = String(fromChain || "").trim().toLowerCase();
    var srcKey = hasOwn(COMPACT_SOURCE_BY_CHAIN, fromKeyRaw)
      ? COMPACT_SOURCE_BY_CHAIN[fromKeyRaw]
      : "";
    var normAmt = normalizeAmount(amount);
    if (!srcKey || !normAmt) return "";
    var amtToken = normAmt.replace(".", "p");
    var rawToChain = String(toChain || "").trim();
    var rawToToken = String(toToken || "").trim();
    var lowerChain = rawToChain.toLowerCase();

    if (lowerChain === "solana-mainnet-beta" || lowerChain === "solana" || lowerChain === "sol") {
      var solTok = /^0x[eE]{40}$/.test(rawToToken)
        ? "SOL"
        : (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(rawToToken) ? rawToToken : "");
      if (!solTok) return "";
      var solPayload = "ls-" + srcKey + "-" + solTok + "-" + amtToken;
      return solPayload.length <= 64 ? solPayload : "";
    }

    var evmChain = (!/^sol(?:ana(?:-mainnet-beta)?)?$/.test(lowerChain) && resolveChainId(lowerChain))
      || (/^[1-9]\d{0,9}$/.test(lowerChain) ? lowerChain : "");
    if (evmChain) {
      var b64 = encodeAddressBytesBase64Url(rawToToken);
      if (!b64) return "";
      var evmPayload = "le-" + srcKey + "-" + evmChain + "-" + b64 + "-" + amtToken;
      return evmPayload.length <= 64 ? evmPayload : "";
    }
    return "";
  }

  function decodeCompact(value) {
    var trimmed = String(value || "").trim();
    var match = COMPACT.exec(trimmed);
    if (match) {
      return (
        "fromChain=" + match[1] +
        "&fromToken=" + match[2] +
        "&toChain=" + match[3] +
        "&toToken=" + match[4] +
        "&amount=" + match[5].replace("p", ".")
      );
    }
    var evmMatch = COMPACT_EVM_LISTING.exec(trimmed);
    if (evmMatch) {
      var evmAddr = decodeAddressBytesHex(evmMatch[3]);
      if (!evmAddr) return "";
      return (
        "fromChain=" + COMPACT_USDC_SOURCES[evmMatch[1]] +
        "&fromToken=USDC" +
        "&toChain=" + evmMatch[2] +
        "&toToken=" + evmAddr +
        "&amount=" + evmMatch[4].replace("p", ".")
      );
    }
    var solMatch = COMPACT_SOL_LISTING.exec(trimmed);
    if (solMatch) {
      var solAddr = solMatch[2] === "SOL" ? NATIVE_ETH : solMatch[2];
      return (
        "fromChain=" + COMPACT_USDC_SOURCES[solMatch[1]] +
        "&fromToken=USDC" +
        "&toChain=solana-mainnet-beta" +
        "&toToken=" + solAddr +
        "&amount=" + solMatch[3].replace("p", ".")
      );
    }
    return "";
  }

  // Plain query strings, compact startapp, and Telegram startapp payloads (query string or base64url).
  function decodeStartParam(value) {
    var raw = String(value || "").trim();
    if (!raw) return "";
    if (raw.charAt(0) === "?") raw = raw.slice(1);
    if (raw.indexOf("%") !== -1 && raw.indexOf("=") === -1) {
      try {
        raw = decodeURIComponent(raw);
      } catch (err) {
        return "";
      }
    }
    var compact = decodeCompact(raw);
    if (compact) return compact;
    if (raw.indexOf("=") !== -1 || raw.charAt(0) === "{") return searchFromDecoded(raw);
    return searchFromDecoded(decodeBase64Url(raw));
  }

  function resolveChainId(chainRaw) {
    if (hasOwn(CHAINS, chainRaw)) return CHAINS[chainRaw];
    if (hasOwn(ALLOWED_CHAIN_IDS, chainRaw)) return ALLOWED_CHAIN_IDS[chainRaw];
    return "";
  }

  function resolveAllowlistedAsset(chainRaw, tokenRaw) {
    var chainLower = String(chainRaw || "").toLowerCase();
    var tokenLower = String(tokenRaw || "").toLowerCase();
    var chainId = resolveChainId(chainLower);
    if (!chainId) return null;

    var bySymbol = hasOwn(TOKEN_ADDRESSES, tokenLower) ? TOKEN_ADDRESSES[tokenLower] : null;
    if (bySymbol && hasOwn(bySymbol, chainId)) {
      return { address: bySymbol[chainId], chainId: chainId };
    }

    if (chainId === "solana-mainnet-beta") {
      if (tokenLower === SOLANA_USDC.toLowerCase()) {
        return { address: SOLANA_USDC, chainId: chainId };
      }
      if (/^0x[e]{40}$/.test(tokenLower)) {
        return { address: NATIVE_ETH, chainId: chainId };
      }
      return null;
    }

    if (!/^0x[0-9a-f]{40}$/.test(tokenLower)) return null;
    var symbols = ["eth", "bnb", "usdc"];
    for (var i = 0; i < symbols.length; i++) {
      var canonical = TOKEN_ADDRESSES[symbols[i]] && TOKEN_ADDRESSES[symbols[i]][chainId];
      if (canonical === tokenLower) {
        return { address: canonical, chainId: chainId };
      }
    }
    return null;
  }

  // Listing buttons always fund from an allowlisted asset (USDC/ETH/SOL), while the
  // destination may be any validated Squid catalog token contract/mint/denom.
  function resolveDestinationAsset(chainRaw, tokenRaw) {
    var rawChain = String(chainRaw || "").trim();
    var rawToken = String(tokenRaw || "").trim();
    if (!rawChain || !rawToken) return null;

    var allowlisted = resolveAllowlistedAsset(rawChain, rawToken);
    if (allowlisted) return allowlisted;

    var chainLower = rawChain.toLowerCase();
    var isSolChain = chainLower === "solana-mainnet-beta" || chainLower === "solana" || chainLower === "sol";
    var evmChain = (!isSolChain && resolveChainId(chainLower)) || (/^[1-9]\d{0,9}$/.test(chainLower) ? chainLower : "");
    if (evmChain) {
      if (!/^0x[0-9a-fA-F]{40}$/.test(rawToken) || /^0x0{40}$/i.test(rawToken)) {
        return null;
      }
      var lowerAddr = rawToken.toLowerCase();
      if (hasOwn(USDC_CHAIN_BY_ADDRESS, lowerAddr) && USDC_CHAIN_BY_ADDRESS[lowerAddr] !== evmChain) {
        return null;
      }
      if (evmChain === "137" && lowerAddr === NATIVE_ETH) {
        return null;
      }
      return { address: lowerAddr, chainId: evmChain };
    }

    if (chainLower === "solana-mainnet-beta" || chainLower === "solana" || chainLower === "sol") {
      if (/^0x[eE]{40}$/.test(rawToken)) {
        return { address: NATIVE_ETH, chainId: "solana-mainnet-beta" };
      }
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(rawToken)) {
        return { address: rawToken, chainId: "solana-mainnet-beta" };
      }
      return null;
    }

    if (chainLower === "sui-mainnet" || chainLower === "sui") {
      var suiMatch = /^(0x[0-9a-fA-F]{1,64})::([A-Za-z_][A-Za-z0-9_]*)::([A-Za-z_][A-Za-z0-9_]*)$/.exec(rawToken);
      if (!suiMatch) return null;
      return {
        address: suiMatch[1].toLowerCase() + "::" + suiMatch[2] + "::" + suiMatch[3],
        chainId: "sui-mainnet"
      };
    }

    if (chainLower === "xrpl-mainnet" || chainLower === "xrpl") {
      if (rawToken.toLowerCase() === "xrp") {
        return { address: "xrp", chainId: "xrpl-mainnet" };
      }
      var xrplMatch = /^([0-9A-Fa-f]{3,40})\.([1-9A-HJ-NP-Za-km-z]{25,35})$/.exec(rawToken);
      if (!xrplMatch) return null;
      return { address: xrplMatch[1].toUpperCase() + "." + xrplMatch[2], chainId: "xrpl-mainnet" };
    }

    if (chainLower === "stellar-mainnet" || chainLower === "stellar") {
      if (/^C[A-Z2-7]{55}$/.test(rawToken)) {
        return { address: rawToken, chainId: "stellar-mainnet" };
      }
      return null;
    }

    if (chainLower === "bitcoin") {
      if (rawToken.toLowerCase() === "satoshi") {
        return { address: "satoshi", chainId: "bitcoin" };
      }
      return null;
    }

    if (/^[a-z][a-z0-9_]{1,24}-[a-z0-9-]{1,16}$/.test(chainLower) || hasOwn(COSMOS_BARE_CHAINS, chainLower)) {
      var ibcMatch = /^ibc\/([0-9A-Fa-f]{64})$/.exec(rawToken);
      if (ibcMatch) {
        return { address: "ibc/" + ibcMatch[1].toUpperCase(), chainId: chainLower };
      }
      if (/^(?:factory\/[A-Za-z0-9._\/-]{3,120}|[a-z][a-z0-9\/._-]{2,63})$/.test(rawToken)) {
        return { address: rawToken, chainId: chainLower };
      }
    }

    return null;
  }

  // Human token units for the widget input. Zero, wei blobs, and junk are ignored.
  function normalizeAmount(raw) {
    var value = String(raw || "").trim();
    if (!/^(?:0|[1-9]\d{0,17})(?:\.\d{1,18})?$/.test(value)) return "";
    if (value.indexOf(".") !== -1) {
      value = value.replace(/0+$/, "").replace(/\.$/, "");
    }
    if (!/[1-9]/.test(value)) return "";
    return value;
  }

  function resolve(search, startParam) {
    var params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    var embedded = decodeStartParam(startParam || firstRaw(params, START_KEYS));
    var fallback = new URLSearchParams(embedded);
    var rawFromChain = pick(params, fallback, CHAIN_KEYS, true);
    var rawFromToken = pick(params, fallback, TOKEN_KEYS, true);
    var rawToChain = pick(params, fallback, TO_CHAIN_KEYS, false);
    var rawToToken = pick(params, fallback, TO_TOKEN_KEYS, false);
    var fromAsset = resolveAllowlistedAsset(rawFromChain, rawFromToken);
    var toAsset = resolveDestinationAsset(rawToChain, rawToToken);
    var defaultAmount = "";
    if ((!fromAsset || !toAsset) && !rawFromChain && !rawFromToken && !rawToChain && !rawToToken) {
      var assetKey = pick(params, fallback, ASSET_KEYS, true);
      var shortcut = assetKey && hasOwn(ASSET_SHORTCUTS, assetKey) ? ASSET_SHORTCUTS[assetKey] : null;
      if (shortcut) {
        fromAsset = resolveAllowlistedAsset(shortcut.fromChain, shortcut.fromToken);
        toAsset = resolveDestinationAsset(shortcut.toChain, shortcut.toToken);
        defaultAmount = shortcut.amount || "";
      }
    }
    if (!fromAsset || !toAsset) return null;
    var result = { from: fromAsset, to: toAsset };
    var rawAmount = pick(params, fallback, AMOUNT_KEYS, false);
    var amount = rawAmount ? normalizeAmount(rawAmount) : normalizeAmount(defaultAmount);
    if (amount) result.amount = amount;
    return result;
  }

  root.CoinEasySquidPrefill = {
    resolve: resolve,
    encodeListingStartApp: encodeListingStartApp
  };
})(typeof globalThis !== "undefined" ? globalThis : this);

if (typeof module !== "undefined" && module.exports) {
  module.exports = globalThis.CoinEasySquidPrefill;
}
