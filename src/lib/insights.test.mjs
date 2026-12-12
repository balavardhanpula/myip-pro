import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duration, insights } from './insights.ts'
const fast = {
  down: 213,
  up: 25,
  samples: [15, 15, 15],
  downLatency: 19,
  upLatency: 20,
}
test('download durations use decimal GB and reject invalid sizes', () => {
  assert.equal(duration(1, 100), '1m 20s')
  assert.equal(duration(2.5, 100), '3m 20s')
  assert.equal(duration(1, 0), null)
  for (const n of [NaN, 0, -3, Infinity, 1000001])
    assert.equal(duration(n, 100), null)
})
test('a latency-only test does not infer speed or playback', () => {
  assert.equal(insights({ samples: [2, 4] }), null)
})
test('full scores are bounded at 100', () => {
  assert.equal(insights(fast).score, 100)
  assert.equal(insights(fast).partial, false)
  assert.equal(insights(fast).activities.length, 6)
})
test('unknown loaded latency is omitted rather than scored', () => {
  const r = insights({ ...fast, downLatency: null, upLatency: undefined })
  assert.equal(r.peak, null)
  assert.equal(r.partial, true)
  assert.equal(r.parts.at(-1).score, null)
  assert.equal(r.score, 100)
})
test('slow upload and loaded delays affect interactive usage independently of 4K downloads', () => {
  const r = insights({
    ...fast,
    up: 2.21,
    samples: [45, 45],
    downLatency: 1083,
    upLatency: 2219,
  })
  assert.deepEqual(r.extra, [1038, 2174])
  assert.equal(r.activities[0].grade, 'Excellent')
  assert.equal(r.activities[2].grade, 'Fair')
  assert.equal(r.activities[4].grade, 'Limited')
  assert.equal(r.parts.at(-1).score, 0)
})
test('a faster loaded probe cannot yield negative added delay', () => {
  assert.deepEqual(
    insights({ ...fast, downLatency: 1, upLatency: null }).extra,
    [0, null],
  )
})
