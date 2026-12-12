import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expandIpv6, isEui64, tunnelType, ptrName, ipv6Score } from './ipv6.ts'
import { parseTrace } from './connection.ts'
import { vpnSignals, vpnVerdict, utcOffset } from './vpnCheck.ts'
import {
  rpm,
  rpmLevel,
  speedScore,
  responsivenessScore,
  privacyScore,
} from './scores.ts'
import { advice } from './advice.ts'
import { shareFragment, readFragment, sharedMetrics } from './shareLink.ts'
import { stats } from './metrics.ts'
import { routeFromPath, ROUTES, legacyRedirect, BRAND } from './routes.ts'
import { headTags, withRoute, sitemap } from './seo.ts'
import { summaryText } from './report.ts'

test('IPv6 expansion', () => {
  assert.deepEqual(expandIpv6('2001:db8::1'), [0x2001, 0xdb8, 0, 0, 0, 0, 0, 1])
  assert.deepEqual(expandIpv6('::'), [0, 0, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(
    expandIpv6('::ffff:192.0.2.1'),
    [0, 0, 0, 0, 0, 0xffff, 0xc000, 0x201],
  )
  assert.equal(expandIpv6('1::2::3'), null)
  assert.equal(expandIpv6('2001:db8:1:2:3:4:5:6:7'), null)
  assert.equal(expandIpv6('gggg::1'), null)
})

test('EUI-64 and tunnel detection', () => {
  assert.equal(isEui64('2001:db8::211:22ff:fe33:4455'), true)
  assert.equal(isEui64('2001:db8::a1b2:c3d4:e5f6:789'), false)
  assert.equal(tunnelType('2002:c000:201::1'), '6to4')
  assert.equal(tunnelType('2001:0:4136:e378::1'), 'Teredo')
  assert.equal(tunnelType('2001:db8::1'), null)
})

test('reverse DNS names', () => {
  assert.equal(ptrName('192.0.2.10'), '10.2.0.192.in-addr.arpa')
  assert.equal(
    ptrName('2001:db8::1'),
    '1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2.ip6.arpa',
  )
  assert.equal(ptrName('300.1.1.1'), null)
})

test('IPv6 readiness score', () => {
  const v4 = { ok: true, ip: '192.0.2.1', ms: 30 }
  const none = { ok: false, ip: null, ms: null }
  assert.equal(ipv6Score({ ipv4: v4, ipv6: none, preferred: 'IPv4' }).score, 0)
  const full = ipv6Score({
    ipv4: v4,
    ipv6: { ok: true, ip: '2001:db8::1', ms: 35 },
    preferred: 'IPv6',
  })
  assert.equal(full.score, 10)
  const weak = ipv6Score({
    ipv4: v4,
    ipv6: { ok: true, ip: '2002:c000:201::1', ms: 200 },
    preferred: 'IPv4',
  })
  assert.equal(weak.score, 6)
  assert.equal(weak.checks.filter((c) => c.passed === false).length, 3)
})

test('Cloudflare trace parsing', () => {
  const facts = parseTrace(
    'fl=1\nip=192.0.2.1\ncolo=FRA\nhttp=http/3\ntls=TLSv1.3\nkex=X25519MLKEM768\nwarp=off\ngateway=off\n',
  )
  assert.equal(facts.colo, 'FRA')
  assert.equal(facts.http, 'HTTP/3')
  assert.equal(facts.tls, 'TLS 1.3')
  assert.equal(facts.postQuantum, true)
  assert.equal(facts.warp, 'off')
  assert.equal(facts.gateway, false)
  assert.equal(parseTrace('kex=X25519\n').postQuantum, false)
  assert.equal(parseTrace('').postQuantum, null)
})

const base = {
  ipTimezone: 'Europe/Berlin',
  browserTimezone: 'Europe/Paris',
  countryCode: 'DE',
  languages: ['de-DE', 'en'],
  provider: 'Deutsche Telekom AG',
  flagged: null,
  webrtcMismatch: [],
  warp: 'off',
  reverseDns: 'p5b0c1d2e.dip0.t-ipconnect.de',
  now: new Date('2026-06-01T12:00:00Z'),
}

test('time zone offsets', () => {
  assert.equal(utcOffset('Asia/Kolkata', base.now), 330)
  assert.equal(utcOffset('Europe/Berlin', base.now), 120)
  assert.equal(utcOffset('Not/AZone', base.now), null)
})

test('VPN check: direct connection', () => {
  const v = vpnVerdict(vpnSignals(base))
  assert.equal(v.verdict, 'direct')
  assert.equal(v.consistency, 100)
})

test('VPN check: hosting network and time zone mismatch', () => {
  const v = vpnVerdict(
    vpnSignals({
      ...base,
      ipTimezone: 'America/New_York',
      provider: 'M247 Europe SRL',
      reverseDns: 'vpn-us-12.example.net',
    }),
  )
  assert.equal(v.verdict, 'likely')
  assert.ok(v.consistency < 30)
  assert.equal(v.signals.find((s) => s.id === 'timezone').status, 'flag')
})

test('VPN check: language alone is only a weak clue', () => {
  const v = vpnVerdict(vpnSignals({ ...base, languages: ['en-US'] }))
  assert.equal(v.verdict, 'direct')
  assert.equal(v.consistency, 95)
})

test('VPN check: WARP is a strong signal', () => {
  const v = vpnVerdict(vpnSignals({ ...base, warp: 'on' }))
  assert.equal(v.verdict, 'likely')
})

const run = {
  samples: [20, 22, 20, 22],
  down: 200,
  up: 40,
  downLatency: 40,
  upLatency: 30,
  mode: 'Advanced',
  completed: true,
}

test('RPM from loaded latency', () => {
  assert.equal(rpm([60, 40]), 1200)
  assert.equal(rpm([null, undefined]), null)
  assert.equal(rpmLevel(1200), 'High')
  assert.equal(rpmLevel(500), 'Medium')
  assert.equal(rpmLevel(100), 'Low')
})

test('three scores', () => {
  assert.equal(speedScore(run).value, 100)
  assert.equal(speedScore(null).value, null)
  assert.equal(speedScore({ samples: [20, 21], mode: 'Latency' }).value, null)
  assert.ok(responsivenessScore(run).value > 70)
  assert.match(responsivenessScore(run).note, /RPM/)
  const webrtc = {
    supported: true,
    leaking: false,
    localIps: [],
    publicIps: ['192.0.2.1'],
    candidatesCount: 2,
    statusMessage: '',
  }
  assert.equal(privacyScore(webrtc, ['192.0.2.1'], null).value, 100)
  assert.equal(privacyScore(webrtc, ['198.51.100.7'], null).value, 40)
  assert.equal(
    privacyScore(webrtc, ['192.0.2.1'], '2001:db8::211:22ff:fe33:4455').value,
    75,
  )
  assert.equal(privacyScore(null, [], null).value, null)
})

test('fix advice for weak results only', () => {
  assert.deepEqual(advice(run), [])
  const slow = advice({
    ...run,
    samples: [80, 120, 70, 130],
    down: 8,
    up: 2,
    downLatency: 300,
  })
  const ids = slow.map((a) => a.id)
  for (const id of ['bufferbloat', 'latency', 'jitter', 'download', 'upload'])
    assert.ok(ids.includes(id), id)
  assert.equal(slow[0].severity, 'high')
})

test('share links round-trip measurements only', () => {
  const at = new Date('2026-12-01T10:00:00Z')
  const hash = shareFragment(run, at)
  assert.match(hash, /^#r=[A-Za-z0-9_-]+$/)
  const back = readFragment(hash)
  assert.equal(back.down, 200)
  assert.equal(back.at.toISOString(), at.toISOString())
  const m = sharedMetrics(back)
  assert.deepEqual(stats(m.samples), stats(run.samples))
  assert.equal(shareFragment({ samples: [20, 21], mode: 'Latency' }), null)
  assert.equal(readFragment('#r=bm9wZQ'), null)
  assert.equal(readFragment('#other'), null)
  const evil =
    '#r=' + Buffer.from('[1,-5,1,1,1,null,null,0]').toString('base64url')
  assert.equal(readFragment(evil), null)
})

test('routes map paths to tabs', () => {
  assert.equal(routeFromPath('/'), 'overview')
  assert.equal(routeFromPath('/speed'), 'speed')
  assert.equal(routeFromPath('/speed/'), 'speed')
  assert.equal(routeFromPath('/webrtc-leak/index.html'), 'webrtc')
  assert.equal(routeFromPath('/nope/'), 'overview')
  const paths = Object.values(ROUTES).map((r) => r.path)
  assert.equal(new Set(paths).size, paths.length)
})

test('each tool page gets its own escaped head tags', () => {
  const html = '<head><!-- seo --><title>x</title><!-- /seo --></head>'
  const page = withRoute(html, ROUTES.speed)
  assert.match(
    page,
    /<link rel="canonical" href="https:\/\/[^"]+\/speed\/" \/>/,
  )
  assert.match(page, /Bufferbloat &amp; Responsiveness/)
  assert.doesNotMatch(page, /<title>x<\/title>/)
  assert.match(headTags(ROUTES.history), /noindex/)
  assert.doesNotMatch(sitemap('2026-01-01'), /history/)
  assert.throws(() => withRoute('<head></head>', ROUTES.dns))
})

test('summary includes responsiveness', () => {
  assert.match(
    summaryText(run),
    /Responsiveness: \d+ RPM \((High|Medium|Low)\)/,
  )
})

test('old address redirects to the same page at the new one', () => {
  assert.equal(BRAND, 'Ping Pro')
  assert.equal(
    legacyRedirect('https://ip.balavardhan.dev/speed/?x=1#r=abc'),
    'https://ping.balavardhan.dev/speed/?x=1#r=abc',
  )
  assert.equal(legacyRedirect('https://ping.balavardhan.dev/dns/'), null)
  assert.equal(legacyRedirect('http://localhost:4173/'), null)
})
