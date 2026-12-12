# Roadmap

Fixes and features from the December 2026 review of the `preview` branch, in three phases. Each phase lands on `preview` and is reviewed there before the next one starts.

| Phase | Scope | Status |
|---|---|---|
| 1 | Correctness and trust: bugs and measurement accuracy | ✅ Done |
| 2 | UI/UX, accessibility and performance | ✅ Done, awaiting review on `preview` |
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

## Phase 2: UI/UX, accessibility and performance ✅ Done

Goal: the app feels polished and consistent everywhere, and loads fast.

**Speed test**

- [x] **Step strip** shows Latency ✓ → Download ✓ → Upload … with each value and an estimate such as "about 8 s left". The progress bar is 5 px thick.
- [x] **Gauge fixes.** There is no stray dot at "1000" on the idle gauge, and upload has its own 0–500 Mbps scale.
- [x] **Failures shown in the dial.** A failed test shows a warning icon and an alert with the reason (offline is detected), and the dial button reads "Retry".

**Results**

- [x] **Latency card** at the top shows jitter and latency under load. Bufferbloat reads "79 ms (+49)" everywhere.
- [x] **Clearer labels.**
  - "Advanced" became "Full test" and "Speedometer" became "Gauge view". Stored data is unchanged.
  - Activity targets read "Needs 25 Mbps download".
- [x] **Layout fixes.** The history hint matches the real state, and cards no longer stretch when "How we score" opens.

**Command menu**

- [x] **Items built from the tab list**, plus 11 actions:
  - Run full or latency test
  - Copy IP or summary
  - PDF and JSON
  - Check WebRTC again
  - DNS benchmark
  - Refresh
  - Hide or reveal
  - Theme
  - History
- [x] **Header Search button** at every width, so phones can open the menu.
- [x] **Focus fixes.** Focus returns where it was when the menu closes, the input outline is fixed, and the icons match the nav.
- [x] **Lazy-loaded.** cmdk loads on first open.

**Consistency**

- [x] **DNS tab rebuilt with the shared styles.**
  - Added Quad9 and AdGuard.
  - "Failed" and "Timed out" are shown separately.
  - The fastest resolver is marked.
  - Results are kept across tab switches.
  - The button reads "Re-run benchmark".
- [x] **Commands tab rebuilt with the shared styles.** Snippets wrap instead of being clipped. The unloaded 'Sora' font is gone.
- [x] **Errors** have a danger tint, an icon and an inline Retry, and show on Overview only.
- [x] **Loading.** The address skeleton is sized to the content, device rows show immediately, and the globe spins in to the location.
- [x] **Overview cleanup.**
  - Organization is hidden when it matches Provider.
  - A "What do these mean?" glossary explains the terms.
  - "— ms" is fixed.
  - The Reports card became an "Export ▾" menu.
  - The Device card shows 3 rows, with the rest under "More device details".

**History, share card and PDF**

- [x] **History table** with a download trend line, comparison of two entries with colour-coded changes, and an inline delete confirmation.
- [x] **Share card:** Inter font, score ring, grade, activity chips and the date.
- [x] **PDF:** Speed, Network and Device sections, score and grade, bufferbloat, activities, a readable date and a methodology footer.

**Accessibility**

- [x] **Light-theme contrast** meets WCAG AA: `#0369a1`, `#047857`, `#b45309`, `#b91c1c`. The primary button uses theme tokens and has a visible focus ring.
- [x] **Structure:** a skip link, a labelled nav, an `h1`, headings in each view, and screen-reader announcements on tab changes.
- [x] **Labels and targets:** aria-labels on the theme button and map link, Start's accessible name matches its text, and touch targets are 44 px or larger on touch screens.
- [x] **Globe:** theme-aware colours, a touch-specific hint, and drag redraws throttled to one per frame.
- [x] **Font fixes:** `font-weight` ranges are declared on the variable fonts.

**Performance**

- [x] **Smaller main bundle and offline cache.**
  - html2canvas, canvg and dompurify are stubbed out.
  - jsPDF is excluded from the offline precache.
  - The main JS chunk dropped from 442 KB to 271 KB (87 KB gzip).
  - The precache dropped from 1.35 MB to 0.6 MB.
- [x] **Lazy-loaded** globe and map data, and the command menu.

**Needs checking on a real network:** Quad9 and AdGuard must allow browser (CORS) requests. If either shows "Failed" for everyone, remove it.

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
