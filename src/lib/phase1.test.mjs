import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sustained, steadyRate, payload, limits } from './sustained.ts'
import { anySignal, median, safeReport, pause } from './metrics.ts'
import { isPrivateIp, unexpectedPublicIps } from './webrtcLeak.ts'

test('steady rate skips the ramp even on short capped runs', () => {
  // Slow first 500 ms, then 100 MB/s (800 Mbps) for 1.5 s.
  const samples = [{ time: 0, bytes: 0 }]
  for (let t = 100; t <= 2000; t += 100)
    samples.push({
      time: t,
      bytes: t <= 500 ? t * 10_000 : 5_000_000 + (t - 500) * 100_000,
    })
  assert.equal(steadyRate(samples), 800)
})

test('steady rate excludes the first second of normal runs', () => {
  const samples = [{ time: 0, bytes: 0 }]
  for (let t = 200; t <= 10000; t += 200)
    samples.push({ time: t, bytes: t < 1000 ? t * 100 : t * 1250 })
  assert.equal(steadyRate(samples), 10)
})

test('upload payload is random, not zeros, and reused', () => {
  const a = payload(200_000)
  assert.equal(a.byteLength, 200_000)
  assert.ok(a.some((b) => b !== 0))
  const b = payload(1000)
  assert.equal(b[0], a[0])
})

test('one failed request does not discard the transfer', async (t) => {
  const original = limits.up.cap
  let calls = 0
  try {
    limits.up.cap = 400_000
    t.mock.method(globalThis, 'fetch', async () => {
      calls++
      await new Promise((r) => setTimeout(r, 1))
      return calls === 2 ? new Response('', { status: 503 }) : new Response('')
    })
    const result = await sustained('up', new AbortController().signal, () => {})
    assert.equal(result.bytes, 400_000)
    assert.equal(result.capped, true)
  } finally {
    limits.up.cap = original
  }
})

test('the test fails only when every lane fails', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('', { status: 503 }),
  )
  await assert.rejects(
    sustained('up', new AbortController().signal, () => {}),
    /Transfer failed \(503\)/,
  )
})

test('anySignal aborts when any input aborts', () => {
  const a = new AbortController()
  const b = new AbortController()
  const s = anySignal([a.signal, b.signal])
  assert.equal(s.aborted, false)
  b.abort('why')
  assert.equal(s.aborted, true)
  assert.equal(s.reason, 'why')
})

test('pause rejects as soon as the signal aborts', async () => {
  const c = new AbortController()
  const start = Date.now()
  const p = pause(5000, c.signal)
  setTimeout(() => c.abort(), 5)
  await assert.rejects(p)
  assert.ok(Date.now() - start < 1000)
})

test('median of timings', () => {
  assert.equal(median([]), null)
  assert.equal(median([30, 10, 20]), 20)
  assert.equal(median([10, 20, 30, 41]), 25)
})

test('unfinished runs are marked partial in reports', () => {
  assert.equal(safeReport({ samples: [], mode: 'Advanced' }).partial, true)
  assert.ok(
    !(
      'partial' in
      safeReport({ samples: [], mode: 'Advanced', completed: true })
    ),
  )
  assert.ok(!('partial' in safeReport({ samples: [10] })))
})

test('private, link-local and carrier-grade NAT ranges are local', () => {
  for (const ip of [
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.1',
    '192.168.1.1',
    '169.254.10.1',
    '100.64.0.1',
    '100.127.1.1',
    '127.0.0.1',
    'fe80::1',
    'fd12:3456::1',
    '::1',
  ])
    assert.equal(isPrivateIp(ip), true, ip)
  for (const ip of ['172.32.0.1', '100.128.0.1', '8.8.8.8', '2001:db8::1'])
    assert.equal(isPrivateIp(ip), false, ip)
})

test('WebRTC public addresses are compared with the HTTP addresses', () => {
  // VPN leak: STUN reveals the real IPv4.
  assert.deepEqual(
    unexpectedPublicIps(['198.51.100.7'], ['203.0.113.9', null]),
    ['198.51.100.7'],
  )
  // Same address is fine.
  assert.deepEqual(unexpectedPublicIps(['203.0.113.9'], ['203.0.113.9']), [])
  // Temporary IPv6 from the same /64 is fine.
  assert.deepEqual(
    unexpectedPublicIps(
      ['2001:db8:a:b:1111:2222:3333:4444'],
      [null, '2001:0db8:a:b::99'],
    ),
    [],
  )
  // IPv6 from a different network, or none seen over HTTP, is reported.
  assert.deepEqual(
    unexpectedPublicIps(
      ['2001:db8:ffff::1'],
      ['203.0.113.9', '2001:db8:a:b::1'],
    ),
    ['2001:db8:ffff::1'],
  )
  assert.deepEqual(unexpectedPublicIps(['2001:db8::1'], ['203.0.113.9']), [
    '2001:db8::1',
  ])
  // Nothing to compare against yet.
  assert.deepEqual(unexpectedPublicIps(['198.51.100.7'], [null, undefined]), [])
})
