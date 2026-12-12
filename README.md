# Ping Pro

Browser-based network check-up: public IP, location and ISP, speed test with bufferbloat and responsiveness, WebRTC leak and VPN check, DNS benchmark and IPv6 test. Portfolio tool alongside [Img Magic Pro](https://img.balavardhan.dev/). Formerly MyIP Pro.

**Domain:** `ping.balavardhan.dev` (the old `ip.balavardhan.dev` redirects here)

## Features

- Public IPv4 (ipify) + IPv6 when available
- Approximate geo, ISP and ASN via [ipwho.is](https://ipwho.is/), network prefix via [RIPEstat](https://stat.ripe.net/) and reverse DNS over DNS-over-HTTPS
- Speed, Responsiveness and Privacy scores at a glance
- Connection details from Cloudflare: data centre, HTTP and TLS version, post-quantum key exchange and WARP
- Device fingerprint lite (browser, OS, screen, language)
- Speed test with live gauge, loaded latency, bufferbloat grade, responsiveness (RPM), activity ratings, fix advice, a share card and shareable result links
- WebRTC leak test and a VPN, proxy and hosting check
- IPv6 readiness score out of 10
- DNS-over-HTTPS benchmark for Cloudflare, Google, Quad9 and AdGuard
- Search and command menu (Ctrl/⌘ K) and CLI snippets
- PDF and JSON reports, optional local history with comparisons
- A separate page for each tool (`/speed/`, `/webrtc-leak/`, `/dns/`, `/ipv6/`, `/commands/`), with a sitemap and robots.txt
- Installable PWA
- Dark / light theme (persisted in `localStorage`)

No backend, accounts, or ads. Location is approximate and based on your public IP.

## Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4
- Lucide React

## Local development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Deploy

Static Vite build — works on **Cloudflare Pages** or **Vercel**.

1. Connect the repo
2. Build command: `npm run build`
3. Output directory: `dist`
4. Point `ping.balavardhan.dev` at the project
5. Keep `ip.balavardhan.dev` pointed at the same project, or set a host-level 301 redirect to `ping.balavardhan.dev`. Either way, old links land on the same page at the new address: the app sends visitors from the old host to the same path, query and `#fragment` on the new one, and every page's canonical link names the new address.

The build writes one HTML page per tool, such as `dist/speed/index.html`, each with its own title, description and canonical link, plus `sitemap.xml` and `robots.txt`. Both hosts serve these folders without extra configuration. Page addresses, titles and the brand name live in `src/lib/routes.ts`.

## Dashboard and privacy

The interactive globe uses bundled Natural Earth geography from world-atlas. Drag or use arrow keys to rotate. Double-click or press Home to reset. The marker shows the approximate public IP location, which can differ from the device location.

IP and location lookups contact ipify and ipwho.is. Timing and transfer tests and connection details use Cloudflare. The network prefix comes from RIPEstat (RIPE NCC) and reverse DNS from Google Public DNS. WebRTC uses Google STUN, and DNS benchmarks contact Cloudflare, Google, Quad9 and AdGuard. The IPv6 test contacts ipify. Providers can see the requesting IP. The dashboard does not require an account.

The speed test warms the connection with one untimed request and samples 12 idle round trips, then runs up to four concurrent downloads for 12 seconds (320 MB payload cap) and three concurrent uploads for 10 seconds (80 MB cap). Upload payloads are random bytes. Protocol overhead is additional. Live rates use a rolling window. The final rate counts received or acknowledged bytes over elapsed time after ramp-up: the first second is excluded, or the first quarter of the run when a fast connection reaches the data cap sooner. A failed request is retried up to twice per connection, and the test fails only when every connection fails. Loaded latency probes run during transfers. Short tests can finish before a probe returns. Latency is the mean round trip. Jitter is the mean absolute difference between consecutive timings. Values include browser and connection overhead and are estimates. The latency-only option skips bulk transfers. A running test continues when you switch tabs. Stopped or failed tests are never saved or exported.

The overview latency is the median of five round trips to Cloudflare after one warm-up request, until you complete a speed test. The DNS benchmark sends one warm-up query to each resolver, then reports the median of four timed queries.

The WebRTC check compares the public addresses WebRTC exposes with the addresses websites see over HTTP. A different public address can mean a VPN or proxy does not cover WebRTC. IPv6 is compared by /64 network because browsers rotate temporary addresses.

Responsiveness is round trips per minute under load: 60,000 divided by the average loaded latency, the measure Apple's networkQuality uses. Below 300 is low, 300 to 1,000 medium and above 1,000 high. Results list fix advice for bufferbloat above 30 ms, idle latency above 60 ms, jitter above 15 ms, download below 25 Mbps and upload below 10 Mbps.

The overview scores split the quality score in two. Speed averages the download and upload scores. Responsiveness averages the idle, stability and under-load scores. Privacy starts at 100 and loses 60 when WebRTC shows a public address websites do not see, 15 when it shows a local address, and 25 when the IPv6 address embeds the device's hardware (MAC) address (EUI-64).

The VPN and proxy check runs in the browser and contacts no extra service. It compares the device time zone with the IP location's time zone (by UTC offset), browser language regions with the IP country, the provider name with known hosting, cloud and VPN operators, WebRTC public addresses with the HTTP address, Cloudflare's WARP flag and the reverse DNS name. Each mismatch lowers a consistency score. A hosting network, WARP or a WebRTC mismatch alone makes a VPN "likely". These are clues, not proof. Tor is detected only when the exit relay's network or name gives it away.

The IPv6 test fetches an IPv4-only, an IPv6-only and a dual-stack address from ipify, twice each, and times the second request. Reaching the IPv6-only host earns 6 points, using IPv6 for the dual-stack host 2, native IPv6 rather than 6to4 or Teredo 1, and IPv6 latency within 1.5× + 20 ms of IPv4 1.

Shared result links carry download, upload, latency, jitter, loaded latency and the test time in the URL fragment (`#r=…`), which browsers never send to a server. They hold no address or device details. Opening one shows the result with the same scoring and advice.

History is off by default. Enabling it keeps up to 20 entries on this device, including addresses, provider, timestamps and performance. It records completed tests, plus a lookup entry when your address or provider changes. Turning history off deletes the entries. Hide details masks identifying data in the interface and limits JSON and PDF downloads to performance metrics. Shared text always uses this restricted format. Full reports may include personal information.

The installable app caches static assets only. Fresh network measurements require connectivity. Run `npm run check` and `npm run build` with Node 24 before deployment.

## Results

Completed speed tests show estimated suitability for six activities. These use Ping Pro thresholds and do not contact streaming or gaming services. Expand each activity to see the targets. The quality score averages the available download, upload, idle response, jitter and loaded-delay scores. Missing probes produce a partial estimate. Bufferbloat is estimated from the largest observed increase over idle latency. These estimates are heuristics, not service guarantees.

Charts show rolling rates from the transfer samples. Legacy Quick results remain in local history and are excluded from new speed comparisons. With local history enabled, comparisons use the previous saved test of the same mode. The PNG share card includes only the mode, estimated score, speed, latency and jitter. The download calculator uses decimal GB and assumes a constant rate.
