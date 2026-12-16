<p align="center">
  <img src="docs/brand/coineasy-logo-oct.svg" alt="CoinEasy" width="280">
</p>

# CoinEasy Swap · 코인이지 스왑

**한국어** · **English**

스퀴드 공식 위젯을 쓰는 텔레그램 미니앱입니다. (`t.me/Squid_quiz_bot/swap`)

Telegram Mini App that mounts Squid’s official swap widget. (`t.me/Squid_quiz_bot/swap`)

[웹사이트](https://www.coineasy.xyz/) · [인사이트](https://insights.coineasy.xyz/) · [배우기](https://learn.coineasy.xyz/) · [X](https://x.com/Coiniseasy) · [텔레그램](https://t.me/coiniseasy) · [YouTube](https://www.youtube.com/@CoinEasy)

---

# coineasy-swap

CoinEasy x Squid swap, a Telegram Mini App (`t.me/Squid_quiz_bot/swap`).

## What it is

- `index.html` mounts Squid's official widget (`@0xsquid/widget` 8.0.0) directly in the page. Quotes and routes come from Squid's API (`v2.api.squidrouter.com`); transactions can be tracked on `scan.squidrouter.com`.
- No iframe. Squid's wallet code (WalletConnect modal and deep links) checks `window.Telegram` and whether it runs in a frame. In the old iframe it could not see Telegram and tried to navigate the top window, so wallet hand-off failed in Telegram.
- `page.js`: Telegram chrome (black header, vertical swipe off). On a phone, and inside the Telegram Mini App on a phone, the primary path is opening this swap page in a wallet app (OKX, MetaMask, Trust, with the current amount and tokens). Those buttons use official https universal links through `Telegram.WebApp.openLink`, or `window.location` outside Telegram. WalletConnect stays a secondary option below: a QR, a copy-URI control, and buttons that open official https WalletConnect links so the Mini App stays open for the session to return. The desktop help card is unchanged. When the page is already inside a wallet in-app browser, the open-in-wallet buttons are hidden. The desktop fallback pills still try a native scheme first, then the https dApp link. Injected options in the widget list stay hidden in Telegram.
- `page.css`: page styling after squid.inc (black, neon `#E6FA36`, lavender `#BC8EE4`, Geist).
- `widget.html`: old entry point, forwards to `index.html` with the same query.
- `squid-mount.js`: built from `mount-entry.js` (`cd build && npm install && sh build.sh`).

## Verify / 확인

`node --test prefill.test.mjs`

No query string: the swap widget still loads, and a previous token pair can be restored.

`?fromChain=8453&fromToken=ETH&toChain=42161&toToken=USDC&amount=0.01`

Chains, tokens, and the amount `0.01` are filled. The user signs in their own wallet. Accepted amount names are `amount`, `fromAmount`, and `from_amount` (human token units, not wei). Unknown chains, tokens, or amounts are ignored.

A Telegram mini app can pass the same query string, its base64url form, or a compact `8453-USDC-42161-ETH-100` startapp value (use `p` for a decimal point), as `Telegram.WebApp.initDataUnsafe.start_param` or `tgWebAppStartParam`.

쿼리 없이 열면 위젯이 그대로 뜨고, 이전에 고른 토큰을 복원할 수 있습니다. 위 주소처럼 열면 체인, 토큰, 수량이 채워지고 서명은 내 지갑에서 합니다. 수량은 사람이 읽는 단위입니다. 알 수 없는 체인, 토큰, 수량은 무시합니다.
