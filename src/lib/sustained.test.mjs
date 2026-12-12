import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextSize, rate, sustained, limits } from './sustained.ts'
import { safeReport } from './metrics.ts'
test('request size adapts within limits', () => {
  assert.equal(nextSize(32000, 50, 4000000), 128000)
  assert.equal(nextSize(32000, 3000, 4000000), 16000)
  assert.equal(nextSize(3000000, 20, 4000000), 4000000)
})
test('window counts parallel bytes once and includes stalls', () => {
  assert.equal(
    rate(
      [
        { time: 0, bytes: 0 },
        { time: 1000, bytes: 1000000 },
        { time: 2000, bytes: 3000000 },
        { time: 2500, bytes: 3000000 },
      ],
      1800,
    ),
    10.7,
  )
})
test('parallel transfers respect payload budget', async (t) => {
  let bytes = 0,
    active = 0,
    peak = 0
  const original = limits.up.cap
  try {
    limits.up.cap = 550000
    t.mock.method(globalThis, 'fetch', async (_, opts) => {
      bytes += opts.body.byteLength
      peak = Math.max(++active, peak)
      await new Promise((resolve) => setTimeout(resolve, 1))
      active--
      return new Response('')
    })
    const result = await sustained('up', new AbortController().signal, () => {})
    assert.equal(bytes, 550000)
    assert.equal(result.bytes, bytes)
    assert.equal(peak, 3)
    assert.equal(result.capped, true)
  } finally {
    limits.up.cap = original
  }
})
test('stopping aborts every request and returns no score', async (t) => {
  const c = new AbortController()
  let stopped = 0
  t.mock.method(
    globalThis,
    'fetch',
    (_, opts) =>
      new Promise((_, reject) =>
        opts.signal.addEventListener('abort', () => {
          stopped++
          reject(opts.signal.reason)
        }),
      ),
  )
  const test = sustained('down', c.signal, () => {})
  c.abort()
  await assert.rejects(test, { name: 'AbortError' })
  assert.equal(stopped, 4)
})
test('redacted reports include loaded latency without addresses', () => {
  const r = safeReport({
    mode: 'Advanced',
    samples: [21],
    downLatency: 80,
    upLatency: 120,
    ip: 'private',
  })
  assert.equal(r.downloadLatencyMs, 80)
  assert.equal(r.uploadLatencyMs, 120)
  assert.ok(!('ip' in r))
})
