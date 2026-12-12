# Roadmap

Fixes and features from the December 2026 review of the `preview` branch, in three phases. Each phase lands on `preview` and is reviewed there before the next one starts.

| Phase | Scope | Status |
|---|---|---|
| 1 | Correctness and trust: bugs and measurement accuracy | ✅ Done |
| 2 | UI/UX, accessibility and performance | ✅ Done |
| 3 | New features and SEO | ✅ Done, awaiting review on `preview` |
| Rename | Ping Pro at `ping.balavardhan.dev` | ✅ Done, awaiting review on `preview` |
| Later | Packet loss, VPN lookup service | ⏸ Optional |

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

## Phase 3: New features and SEO ✅ Done

Goal: clearly better than whatismyip, ipleak and fast.com.

**SEO**

- [x] **A separate page for each tool:** `/speed/`, `/webrtc-leak/`, `/dns/`, `/ipv6/` and `/commands/`.
  - The build writes one HTML file per tool, each with its own title, description, canonical link and Open Graph tags.
  - The nav uses real links, so search engines can follow them, and Back and Forward move between tools.
  - `/history/` exists but is kept out of search (`noindex`) and the sitemap.
  - `/what-is-my-ip` was dropped: the home page already targets that search, and a copy would split ranking between two identical pages.
- [x] **Sitemap, robots.txt and structured data** (schema.org `WebApplication`).
- [x] **One place for the brand:** the name, address and titles live in `src/lib/routes.ts`, ready for the rename.

**Features**

- [x] **Shareable result links.** "Copy link" on the results puts the measurements in the `#fragment`, which never reaches a server. Opening a link shows the full result with scoring and fix advice, plus "Test your connection".
- [x] **VPN, proxy, Tor and hosting check** on the Privacy tab, with a consistency score.
  - Compares the device time zone, browser language, provider, WebRTC, WARP and reverse DNS with the IP data.
  - Local checks only: no extra lookup service, as decided.
  - The Network card shows the verdict.
- [x] **Fix advice:** a "How to improve" section on the results for bufferbloat, idle latency, jitter, slow download and slow upload.
- [x] **IPv6 readiness score** out of 10 on a new IPv6 tab. It tests an IPv6-only site, dual-stack preference, native vs tunnelled IPv6, and IPv6 latency.
- [x] **Connection card:** Cloudflare data centre, HTTP and TLS version, post-quantum key exchange and WARP, from `/cdn-cgi/trace`.
- [x] **Responsiveness (RPM)** in the results, the latency card, the PDF and the text summary.
- [x] **Network prefix and reverse DNS** on the Network card, from RIPEstat and a DNS-over-HTTPS PTR lookup.
- [x] **Three-score summary** on Overview: Speed, Responsiveness and Privacy. Privacy also flags IPv6 addresses that embed the device's MAC address.

**Docs and tests**

- [x] **README:** features, methodology for every new check, deploy notes and the Node version.
- [x] **Tests:** 17 new unit tests, 54 in total.

**Needs checking on a real network.** These services must allow browser (CORS) requests; each one fails quietly and shows "Unavailable" if not:

- Cloudflare `/cdn-cgi/trace`, for the Connection card and the WARP check
- RIPEstat, for the network prefix
- Google DNS `PTR`, for reverse DNS
- Quad9 and AdGuard, from Phase 2

---

## Later

- [x] **Renamed to Ping Pro** at `ping.balavardhan.dev`.
  - The name, address and page titles come from `src/lib/routes.ts`. The header, install name, share card, PDF and download file names follow.
  - Visits to `ip.balavardhan.dev` move to the same page on the new address, shared result links included. Canonical links name the new address.
  - The icon stays: its pulsing signal already fits the name.
  - Still to do outside the code: point `ping.balavardhan.dev` at the host, ideally add a host-level 301 from `ip.balavardhan.dev`, and run a trademark search for "Ping Pro".
- [ ] **Packet loss (optional).** Needs a small Cloudflare Worker that issues TURN credentials, the first piece of server code.
- [ ] **Optional VPN lookup service** such as ipapi.is, for more accurate VPN and Tor detection. It would send visitors' IPs to one more third party.
