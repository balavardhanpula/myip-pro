# Roadmap

Fixes and features from the December 2026 review of the `preview` branch, in three phases. Each phase lands on `preview` and is reviewed there before the next one starts.

| Phase | Scope | Status |
|---|---|---|
| 1 | Correctness and trust: bugs and measurement accuracy | ✅ Done, awaiting review on `preview` |
| 2 | UI/UX, accessibility and performance | ⏳ Not started |
| 3 | New features, rename and SEO | ⏳ Not started |

---

## Phase 1: Correctness and trust ✅ Done

Goal: every number the app shows is right, and nothing is silently lost.

**Bugs**

- [x] **A running speed test keeps going when you switch tabs.** The Speed view stays mounted, and a "Speed test running" button in the header leads back to it.
- [x] **Stopped or failed runs are never saved or exported.** Overview, reports and history use the last completed test. Unfinished runs are marked `partial`.
- [x] **The WebRTC check compares its public addresses with the HTTP addresses**, so it now catches the classic VPN leak.
  - IPv6 is compared by /64 network.
  - 169.254/16, 100.64/10 and `::1` count as local addresses.
  - The scan finishes when gathering completes instead of always waiting 4 s.
- [x] **Overview latency is the median of 5 warm round trips**, not one cold request, and it no longer pre-fills the speed test.
- [x] **History is reliable.**
  - A test always saves through the latest callback, and each save re-reads storage first.
  - History syncs across browser tabs through `storage` events.
  - Malformed entries are ignored.
  - A lookup row is added only when the address or provider changes.
- [x] **Refresh and Retry no longer wipe a completed test.**

**Speed-test accuracy**

- [x] **Larger request sizes and ramp-up exclusion on every run.**
  - Download requests grow to 50 MB, upload requests to 25 MB.
  - The ramp-up is always excluded: the first second, or the first quarter of a data-capped run.
  - The data caps are unchanged (320 MB down, 80 MB up).
- [x] **A failed request is retried up to twice per lane.** The test fails only when every lane fails.
- [x] **Latency-only mode warms the connection first.**
- [x] **The DNS benchmark sends one warm-up query, then reports the median of 4 queries.**
- [x] **Older browsers are supported.** `AbortSignal.any` and `AbortSignal.timeout` have fallbacks for Safari before 17.4, and `crypto.randomUUID` has a fallback for plain HTTP pages.
- [x] **Smaller measurement fixes.**
  - Upload payloads are random bytes.
  - Chart traces contain only real samples.
  - `capped` compares the reserved bytes with the cap.
  - Stop reacts during pauses.

**Robustness**

- [x] **An error boundary** offers Reload and "Clear saved history".
- [x] **IP lookup failures are visible.**
  - A failed location lookup (`success:false`, timeout) is shown under the location.
  - The device timezone is no longer shown as the network timezone.
  - ipwho.is is not called twice.
  - The fallback lookups run in parallel.
  - Offline status is detected.
- [x] **Toast:** the live region is always mounted and old timers are cleared.
- [x] **The `c` copy shortcut** no longer steals type-ahead in dropdowns.
- [x] **Tests:** 11 new unit tests cover ramp exclusion, lane retry, random payload, signals, the `partial` flag, private address ranges and the WebRTC comparison.

---

## Phase 2: UI/UX, accessibility and performance ⏳

Goal: the app feels polished and consistent everywhere, and loads fast.

**Speed test**

- [ ] **Step strip** ("Latency ✓ → Download ✓ → Upload … ~12 s left") with a thicker progress bar.
- [ ] **Gauge fixes.** Remove the stray dot at "1000" on the idle gauge, and give upload its own scale.
- [ ] **Failures shown in the dial.** Show offline and failure states inside the dial, with a "Retry" button.

**Results**

- [ ] **Latency and jitter headline card**, with bufferbloat shown the same way everywhere.
- [ ] **Clearer labels.**
  - "Advanced" becomes "Full test" and "Speedometer" becomes "Gauge view".
  - Activity targets read "Needs 25 Mbps download".
- [ ] **Layout fixes.** Fix the history hint, and use `align-items:start` so opening "How we score" doesn't stretch the other cards.

**Command menu**

- [ ] **Items built from `tabs`**, plus actions: run a test, latency test, hide/reveal, PDF, JSON, copy summary, history.
- [ ] **Header search button** visible at every width.
- [ ] **Focus fixes.** Focus returns where it was when the menu closes, the input outline is fixed, and icons match the nav.

**Consistency**

- [ ] **DNS and Commands tabs restyled.**
  - Both use the shared `.card`/`.btn` styles, and the unloaded 'Sora' font is dropped.
  - The DNS button reads "Re-run benchmark".
  - "Failed" and "Timed out" are shown separately.
  - Quad9 and AdGuard are added, and the winner is marked.
  - DNS results are kept across tab switches.
- [ ] **Errors:** danger styling, an icon and an inline Retry, shown on Overview only.
- [ ] **Loading:** skeletons sized to the content, device rows shown immediately, and the globe animates to the location.
- [ ] **Overview cleanup.**
  - Organization is hidden when it matches Provider.
  - ASN, proxy and IPv6 get ⓘ hints.
  - Exports move into an "Export ▾" button.
  - The Device card collapses.

**History, share card and PDF**

- [ ] **History table:** date, ↓, ↑, latency and score, with a sparkline and highlighted differences. Deleting asks for confirmation.
- [ ] **Share card:** Inter font, score ring, grade, activity chips and the date.
- [ ] **PDF:** sections, two-column tables, score and grade, a readable date and a methodology footer.

**Accessibility**

- [ ] **Light-theme contrast:** `#0369a1`, `#047857`, `#b45309`. The primary button uses theme tokens and a visible focus ring.
- [ ] **Structure:** a skip link, a labelled nav, headings or tablist semantics, and focus or an announcement on tab change.
- [ ] **Labels and targets:** aria-labels on the theme button and map link, Start's accessible name matches its text, and tap targets are 44 px or larger.
- [ ] **Globe:** light-theme colours, a hint suited to touch devices, and RAF-throttled dragging.
- [ ] **Small fixes:** `font-weight: 100 900` in the `@font-face` rules, and the CLI snippet wraps or shows a scroll hint.

**Performance**

- [ ] **Precache only what's used.** `globIgnores` for the jspdf, html2canvas, canvg and purify chunks, and html2canvas and canvg aliased to empty modules.
- [ ] **Lazy-load** the globe and its map data, and the command menu.

---

## Phase 3: New features, rename and SEO ⏳

Goal: clearly better than whatismyip, ipleak and fast.com, under a name that fits.

**Rename**

- [ ] **Rename** to the chosen name (recommended: NetVitals Pro at `net.balavardhan.dev`) after a trademark search.
- [ ] **Update branding:** the manifest, meta and OG tags, and the icons.
- [ ] **Keep the old address working:** redirect `ip.balavardhan.dev`, and keep "What's my IP · Speed test" in the page titles.

**SEO**

- [ ] **Separate URLs:** `/speed`, `/webrtc-leak`, `/dns`, `/ipv6` and `/what-is-my-ip`, each with its own title and description, plus a sitemap and robots.txt.

**Features**

- [ ] **Shareable result links** that keep the data in the `#fragment`.
- [ ] **VPN, proxy, Tor and hosting detection** with a consistency score. It compares timezone, language and WebRTC with the IP data, and can optionally use ipapi.is.
- [ ] **Fix advice:** "What this means and how to fix it" for each failing metric.
- [ ] **IPv6 readiness score** out of 10, like test-ipv6.com.
- [ ] **Connection facts** from Cloudflare's `/cdn-cgi/trace`: HTTP and TLS version, WARP, data centre and post-quantum key exchange.
- [ ] **Responsiveness (RPM)** next to bufferbloat.
- [ ] **ASN, prefix and reverse DNS**, from RIPEstat and a DNS-over-HTTPS PTR lookup.
- [ ] **Three-score summary:** Speed, Responsiveness and Privacy.
- [ ] **Packet loss (optional):** needs a small Cloudflare Worker that issues TURN credentials.

**Docs**

- [ ] **README:** an up-to-date feature list, methodology and Node version.

**Before building:** check that each third-party API allows cross-origin requests from the browser.
