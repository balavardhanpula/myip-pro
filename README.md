# MyIP Pro

Small whatismyip-style network tool — public IP, approximate location, ISP, and device details. Portfolio tool alongside [Img Magic Pro](https://img.balavardhan.dev/).

**Target domain:** `ip.balavardhan.dev`

## Features

- Public IPv4 (ipify) + IPv6 when available
- Approximate geo + ISP via [ipwho.is](https://ipwho.is/)
- Device fingerprint lite (browser, OS, screen, language)
- Copy IP, refresh, download JSON report
- Network latency check against Cloudflare
- WebRTC local-address privacy scan
- DNS-over-HTTPS endpoint benchmark for Cloudflare and Google
- Keyboard command palette and CLI snippets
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
4. Point `ip.balavardhan.dev` (or `myip.balavardhan.dev`) at the project

## Dashboard and privacy

The interactive globe uses bundled Natural Earth geography from world-atlas. Drag or use arrow keys to rotate. Double-click or press Home to reset. The marker shows the approximate public IP location, which can differ from the device location.

IP and location lookups contact ipify and ipwho.is. Timing and transfer tests use Cloudflare. WebRTC uses Google STUN and DNS benchmarks contact Cloudflare and Google. Providers can see the requesting IP. The dashboard does not require an account.

Quick measures 12 HTTP round trips, then a 5 MB download and a 1 MB upload. Advanced warms the connection and samples idle latency, then runs up to four concurrent downloads for 12 seconds (320 MB payload cap) and three concurrent uploads for 10 seconds (80 MB cap). Protocol overhead is additional. Live rates use a rolling window. The final rate counts received or acknowledged bytes over elapsed time, excluding the first second when enough samples exist. Loaded latency probes run during transfers. Short tests can finish before a probe returns. Latency is the mean round trip. Jitter is the mean absolute difference between consecutive timings. Values include browser and connection overhead and are estimates. The latency-only option skips bulk transfers.

History is off by default. Enabling it keeps up to 20 entries on this device, including addresses, provider, timestamps and performance. Turning history off deletes the entries. Hide details masks identifying data in the interface and limits JSON and PDF downloads to performance metrics. Shared text always uses this restricted format. Full reports may include personal information.

The installable app caches static assets only. Fresh network measurements require connectivity. Run npm run check and npm run build with Node 24 before deployment.

## Results

Quick and Advanced tests show estimated suitability for six activities. These use MyIP Pro thresholds and do not contact streaming or gaming services. Expand each activity to see the targets. The quality score averages the available download, upload, idle response, jitter and loaded-delay scores. Missing probes produce a partial estimate. Bufferbloat is estimated from the largest observed increase over idle latency. These estimates are heuristics, not service guarantees.

Advanced charts show rolling rates from the transfer samples. Quick shows single-transfer results. With local history enabled, comparisons use the previous saved test of the same mode. The PNG share card includes only the mode, estimated score, speed, latency and jitter. The download calculator uses decimal GB and assumes a constant rate.
