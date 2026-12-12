import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stats, safeReport, throughput, measureLatency } from './metrics.ts'
import { fetchNetworkInfo } from './fetchNetworkInfo.ts'
test('timings only report jitter with multiple samples', () => {
  assert.deepEqual(stats([]), { latency: null, jitter: null })
  assert.deepEqual(stats([14]), { latency: 14, jitter: null })
  assert.deepEqual(stats([10, 20, 14, 16]), { latency: 15, jitter: 6 })
})
test('report is limited to four performance fields', () => {
  assert.deepEqual(
    safeReport({
      samples: [12, 15],
      ip: '203.0.113.20',
      city: 'Private',
      device: {},
      down: 100,
      up: 30,
    }),
    { latencyMs: 14, jitterMs: 3, downloadMbps: 100, uploadMbps: 30 },
  )
})
test('throughput uses decimal megabits per second', () =>
  assert.equal(throughput(5000000, 500), 80))
test('rejects a nonempty latency response', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('short'))
  await assert.rejects(
    measureLatency(new AbortController().signal),
    /Invalid payload/,
  )
})
test('IPv6-only networks retain the correct address family', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ip: '2001:db8::2' }),
  )
  const info = await fetchNetworkInfo({ timezone: 'UTC' })
  assert.equal(info.ipv4, null)
  assert.equal(info.ipv6, '2001:db8::2')
})
test('offline lookups report failure', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline')
  })
  await assert.rejects(fetchNetworkInfo({}), /lookup services/)
})
test('latency checks request zero bytes and never upload', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(''))
  await measureLatency(new AbortController().signal)
  const [url, options] = mock.mock.calls[0].arguments
  assert.equal(new URL(url).searchParams.get('bytes'), '0')
  assert.equal(options.body, undefined)
})
test('latency probes reject failed HTTP requests', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 503 }),
  )
  await assert.rejects(
    measureLatency(new AbortController().signal),
    /Measurement failed/,
  )
})
