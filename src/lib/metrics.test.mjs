import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stats, safeReport, throughput, measure } from './metrics.ts'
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
test('rejects incomplete downloads', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('short'))
  await assert.rejects(
    measure('down', new AbortController().signal),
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
test('streaming progress follows actual received bytes', async (t) => {
  const fractions = []
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(1000000))
      controller.enqueue(new Uint8Array(4000000))
      controller.close()
    },
  })
  t.mock.method(globalThis, 'fetch', async () => new Response(stream))
  const rate = await measure(
    'down',
    new AbortController().signal,
    (_, fraction) => fractions.push(fraction),
  )
  assert.deepEqual(fractions, [0.2, 1])
  assert.ok(rate > 0)
})
test('rejects a partial stream even if the server reports success', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('short'))
  await assert.rejects(
    measure('down', new AbortController().signal, () => {}),
    /Invalid payload/,
  )
})
