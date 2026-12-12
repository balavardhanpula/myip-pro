import { test } from 'node:test'
import assert from 'node:assert/strict'
import { modeLabel, grade, loadedText } from './labels.ts'
import { fastest, classify } from './dnsBenchmark.ts'
import { summaryText } from './report.ts'

test('test modes have friendly names', () => {
  assert.equal(modeLabel('Advanced'), 'Full test')
  assert.equal(modeLabel('Latency'), 'Latency only')
  assert.equal(modeLabel(undefined), 'Lookup')
})

test('grades and loaded latency text', () => {
  assert.equal(grade(80), 'Excellent')
  assert.equal(grade(60), 'Good')
  assert.equal(grade(40), 'Fair')
  assert.equal(grade(39), 'Limited')
  assert.equal(loadedText(79, 30), '79 ms (+49)')
  assert.equal(loadedText(20, 30), '20 ms (+0)')
  assert.equal(loadedText(null, 30), '—')
})

test('DNS status and fastest resolver', () => {
  assert.equal(classify(20), 'ultra-fast')
  assert.equal(classify(80), 'good')
  assert.equal(classify(200), 'slow')
  assert.equal(
    fastest([
      { id: 'a', latencyMs: 40 },
      { id: 'b', latencyMs: null },
      { id: 'c', latencyMs: 25 },
    ]),
    'c',
  )
  assert.equal(fastest([{ id: 'a', latencyMs: null }]), null)
})

test('shared summary never includes addresses', () => {
  const text = summaryText({
    mode: 'Advanced',
    completed: true,
    samples: [20, 22],
    down: 100,
    up: 20,
    downLatency: 40,
    upLatency: 45,
    ip: '203.0.113.9',
  })
  assert.match(text, /Download: 100 Mbps/)
  assert.match(text, /Estimated quality: \d+\/100/)
  assert.doesNotMatch(text, /203\.0\.113/)
})
