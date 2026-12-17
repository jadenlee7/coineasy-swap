# CoinEasy x Squid Swap (`coineasy-swap`) — Validated Flows & Agent Guide

Telegram Mini App (`https://t.me/Squid_quiz_bot/swap`) and web swap UI deployed to CoinEasy's official subdomain (`https://squid.coineasy.xyz/`) via Netlify (`squidkorea`) and GitHub Pages (`https://jadenlee7.github.io/coineasy-swap/`).

---

## ❌ Anti-patterns

1. **Relying on `@0xsquid/widget`'s built-in `WalletConnect` row on custom origins (`squidkorea.netlify.app` / `github.io`)**
   - **Symptom:** Clicking `Connect` → `WalletConnect` inside `<SquidWidget>` spins indefinitely, logs `"[object Object]"` (`{"level":50,"context":"core/relayer"}`) at `squid-mount.js`, and never emits a `wc:` URI or opens `#coineasy-wc`.
   - **Wrong diagnosis:** Assuming `<wcm-modal>` Shadow DOM harvesting or `OptionsCtrl.subscribe` was attached too late.
   - **Actual cause:** `@0xsquid/react-hooks@10.0.0` hardcodes Squid's own Reown `projectId` (`db6a4f6ff58e4172b2fd52f01360bc49`), whose Allowed Origins on `wss://relay.walletconnect.org` and `pulse.walletconnect.org` are restricted to `*.squidrouter.com` (WebSocket closes with `code: 1006`, HTTP `403`).
   - **Validated fix (PR #17 / `61776a1`):** Intercept `WalletConnect` clicks in the capture phase (`page.js`) unless a custom `window.__coineasyWcProjectId` is configured, and immediately open the fixed `z-index: 2147483647` 1-tap wallet + QR sheet (`#coineasy-wc`) with `autoconnect=1`.

2. **Leaving Squid's `Select your wallet` modal untouched on Solana swaps in WebViews / mobile browsers**
   - **Symptom:** Users on `$ANT`, `$NVDAx`, `$TSLAx`, `$SPYX`, `$OPENAI`, or `$PENGU` tap Squid's yellow `Connect` button and see a completely blank `Select your wallet` modal (`<ul></ul>` with `0` items).
   - **Wrong diagnosis:** Assuming top-of-page `#wallet-primary` banners alone prevent users from tapping the widget's `Connect` CTA.
   - **Actual cause:** `@0xsquid/react-hooks` `useSolanaWallets()` only lists `@wallet-standard` injected extensions (`window.phantom.solana`, `window.okxwallet.solana`), which do not exist inside Telegram WebView or mobile Safari/Chrome.
   - **Validated fix (PR #17 / `61776a1`):** When `scanWalletList()` detects `visibleCount === 0` in `input[placeholder="Select your wallet"]`'s `<ul>`, append a sibling `[data-coineasy-empty-wallets="1"]` container (never mutating React's `<ul>` children) offering `Phantom 앱에서 바로 연결` · `OKX 지갑 앱에서 연결` · `Solflare 앱에서 연결`.

3. **Caching Netlify Edge Function `/api/news` without `Netlify-Vary: query=asset|q`**
   - **Symptom:** Visiting `?asset=vvv` right after `?asset=ant` serves Anthropic headlines with `cache-status: "Netlify Edge"; hit`.
   - **Wrong diagnosis:** Suspecting `PRESET_QUERIES` mapping in `page.js` or `news.js`.
   - **Actual cause:** `netlify-cdn-cache-control: public, max-age=900` without `Netlify-Vary` keys the CDN cache by pathname `/api/news` only, ignoring query parameters.
   - **Validated fix (PR #17 / `61776a1`):** Include `"netlify-vary": "query=asset|q"` inside `CORS_HEADERS` so every `/api/news` response (`204`, empty `200`, RSS `200`, fallback `200`) sends identical `Netlify-Vary` headers (satisfying Netlify's Consistency Rule).

4. **Calling `ModalCtrl.close()` before a WalletConnect session is established**
   - **Symptom:** Wallet app shows `"Pairing aborted / Connection request reset"`.
   - **Actual cause:** `@walletconnect/ethereum-provider` subscribes to `ModalCtrl` and calls `this.signer.abortPairingAttempt()` if the modal closes while `!this.signer.session`. Only call `ModalCtrl.close()` inside `useWalletStore.subscribe` after an address is connected (`mount-entry.js`, PR #16).

5. **Pre-filling `Base (8453) -> Solana` cross-chain chips on initial unauthenticated load or relying only on `/v2/status` URL sniffing for same-chain EVM tx capture**
   - **Symptom:** Unconnected users tapping a `Base -> Solana $NVDAx/$ANT` chip see HTTP `400` (`"Low liquidity, please reduce swap amount"` / `"Swap unavailable"`) from `POST /v2/route` because no Solana recipient pubkey is connected yet; and same-chain EVM swaps (`Base -> Base $VVV/$SPCXc`) never hit `/v2/status`, leaving `#btn-bot-verify` without a `vtxe_` tx hash.
   - **Validated fix (PR #29 & PR #30 / `7a14b4a`):** Keep top chips on routes that quote HTTP 200 immediately without dual-wallet connection (`Base -> Arb $2`, `Base -> $VVV/$SPCXc`, `Solana -> $ANT/$NVDAx`), reset `applyAssetPreset` to each preset's `defaultAmount` unless `amountOverride` was chosen, and wrap `provider.request({ method: "eth_sendTransaction" })` + `useTransactionStore.subscribe` to capture same-chain EVM `txHash` passively into `vtxe_<43b64>`.

---

## ✅ Validated flow

- **Trigger:** User opens a prefilled swap via Telegram Mini App (`?tgWebAppStartParam=ls-s-...` / `le-b-...`), direct query URL (`?fromChain=...&fromToken=...&toChain=...&toToken=...&amount=5`), or 1-tap wallet deep link (`&autoconnect=1`).
- **Path through the system:**
  1. `prefill.js` validates allowlisted source assets (Base/Arbitrum/Ethereum/Optimism/Polygon ETH/USDC + Solana USDC `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`), destination contract/mint case rules, and human unit amounts, populating `window.__coineasyBoot`.
  2. `page.js` renders `#wallet-primary` (Solana vs EVM guidance), `#asset-route`, `#asset-tip` (objective insight + DYOR check), `#asset-dyor-links` (chain explorer + DexScreener + official issuer/CoinGecko), and fetches live headlines from `/api/news?asset=<id>` (`netlify/edge-functions/news.js` with `Access-Control-Allow-Origin: *` + `Netlify-Vary: query=asset|q`).
  3. `mount-entry.js` (`squid-mount.js` bundle) runs `prepareWalletBrowserAutoConnect()`: when opened inside an injected wallet browser (`window.ethereum`, `window.phantom.solana`, `window.okxwallet`) on mobile or with `autoconnect=1`, it requests accounts, seeds `localStorage["squid.wallet.store"]` (`recentConnectorIds`), mounts `<SquidWidget>`, and hides external handoff cards via `useWalletStore.subscribe`.
  4. Inside Telegram or mobile browsers without injected wallets, tapping `#wallet-primary`, Squid's wallet rows, `WalletConnect` (`#coineasy-wc`), or Solana's `[data-coineasy-empty-wallets="1"]` opens official HTTPS Universal Links (`phantom.app/ul/browse/...`, `web3.okx.com/download?deeplink=...`, `metamask.app.link/dapp/...`) synchronously via `Telegram.WebApp.openLink(..., { try_instant_view: false })`.
- **Key files & build:**
  - `index.html`, `_headers`, `page.js`, `page.css`, `prefill.js`, `mount-entry.js` → `squid-mount.js` (`cd build && npm install && sh build.sh`), `netlify/edge-functions/news.js`, `netlify/edge-functions/funnel.js`
  - Unit tests: `node --test prefill.test.mjs` (`67/67` passing)
- **Concrete verified test cases (2026-12-01 deploy `6b0eed30289831f20e1774bc`; 2026-12-14 deploy `6b2037feee031332e01d55e2`):**
  - `?asset=base_arb` → Preloads `squid-mount.js`, pre-fills Base `2 USDC` → Arbitrum `1.989114 USDC` (`HTTP 200`), highlights `$2 첫스왑` + `Base → Arb 첫스왑`, and tapping `Venice $VVV (0x)` resets to `amount=5` (`5 USDC → 0.2202 VVV`, `HTTP 200`, `Connect` active).
  - Solana `$ANT` (`?fromChain=solana-mainnet-beta&fromToken=USDC&toChain=solana-mainnet-beta&toToken=ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe&amount=5`) → Live quote `$5.00 → $5.06 ANT`, Anthropic headlines in `#asset-news`, and clicking Squid `Connect` → `Connect` renders `[data-coineasy-empty-wallets="1"]` (`Phantom` · `OKX` · `Solflare`).
  - Base `$VVV` (`?fromChain=8453&fromToken=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&toChain=8453&toToken=0xacfE6019Ed1A7Dc6f7B508C02d1b04ec88cC21bf&amount=5`) → Live quote `$5.00 → $4.98 VVV`, Venice headlines in `#asset-news` (`netlify-vary: query=asset|q`), and clicking `WalletConnect` pops `#coineasy-wc` (`position: fixed; z-index: 2147483647`) with QR SVG + `autoconnect=1` URL and zero relayer errors.

---

## 🔍 Debugging signals

| Observable symptom | Likely root cause | First command to run |
| :--- | :--- | :--- |
| Different assets show the same news headlines in `#asset-news` | Missing or inconsistent `Netlify-Vary` header across `/api/news` responses | `curl -sI "https://squidkorea.netlify.app/api/news?asset=vvv" \| grep -iE "netlify-vary\|cache-status"` |
| `#asset-news` fails on `jadenlee7.github.io/coineasy-swap/` | Missing `Access-Control-Allow-Origin: *` or wrong `newsEndpointBase()` | `curl -sI "https://squidkorea.netlify.app/api/news?asset=ant" \| grep -i access-control` |
| Clicking `WalletConnect` spins forever and logs `[object Object]` | Capture-phase interception skipped while `window.__coineasyWcProjectId` is unset | Check `name === "walletconnect"` branch in `page.js` capture listener + `node --test prefill.test.mjs` |
| Solana `Select your wallet` opens blank inside Telegram / mobile | `scanWalletList()` returned early on `!inTelegram()` or DOM structure of `input[placeholder="Select your wallet"]` changed | Inspect `walletLists()` and `ensureEmptyWalletFallback()` in `page.js` |
| Changes to `mount-entry.js` do not take effect in production | `squid-mount.js` bundle was not rebuilt before committing | `cd build && sh build.sh && cd .. && node --test prefill.test.mjs` |

---

## ⚠️ Pitfalls

- **Legacy host redirect is server-side (`_redirects`), JS redirect is only a fallback:** `https://squidkorea.netlify.app/*` 301s to `https://squid.coineasy.xyz/:splat` at the Netlify edge, so it also covers Telegram WebViews, wallet in-app browsers, link previews and old DM/pinned links (the `redirectLegacyNetlifyHost()` JS in `page.js` skips Telegram and never runs before a browser safety interstitial). `/api/*` is kept on the legacy host (200 rewrite, listed first) so a POST `/api/funnel` is never downgraded to GET by a 301. Never remove these two rules; `prefill.test.mjs` guards their presence and order.
- **Dual hosting (`squid.coineasy.xyz` + `jadenlee7.github.io/coineasy-swap/`):** GitHub Pages cannot run Netlify Edge Functions, so `newsEndpointBase()` in `page.js` returns `""` on `squid.coineasy.xyz` / `*.netlify.app` and `"https://squid.coineasy.xyz"` everywhere else. Never hardcode relative `fetch("/api/news")` without `newsEndpointBase()`.
- **MetaMask Blockaid & Korean VASP/자본시장법 compliance invariants:** Never call unprompted `eth_requestAccounts` on boot, never monkey-patch `window.ethereum.request` / `window.fetch` / `XMLHttpRequest.prototype.open`, and never list `"추천"` or `"토큰화 주식"` / unlisted pre-IPO company presets (`OpenAI`, `SpaceX`, `Anthropic`, `NVIDIA`, `Tesla`, `S&P500`) in visible HTML/JS.
- **Never mutate React-owned `<ul>` children inside `#squid-root`:** Injecting fallback Solana wallet buttons directly inside Squid's `<ul>` breaks React fiber reconciliation (`removeChild` error) when the user switches tabs/chains. Always attach `[data-coineasy-empty-wallets="1"]` to `ul.parentElement` as a sibling and toggle `.hidden`.
- **Strict security invariants enforced by `prefill.test.mjs`:** Never duplicate `integratorId` outside its single line in `index.html`, never use `console.*` in `index.html`, and never put emojis in `#wallet-primary`.
