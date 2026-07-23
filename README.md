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

## Privacy

All lookups run in the browser against public APIs. This app has no first-party backend,
accounts, analytics, or storage. Requests go directly to ipify, ipwho.is, Cloudflare, and
Google, which may process connection data under their own privacy policies.
