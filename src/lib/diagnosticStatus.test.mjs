import assert from 'node:assert/strict'
import test from 'node:test'
import { getWebRtcStatus, shouldHandleCopyShortcut } from './diagnosticStatus.ts'

test('WebRTC status never treats missing data as safe', () => {
  assert.equal(getWebRtcStatus(null, false), 'unknown')
  assert.equal(getWebRtcStatus(undefined, true), 'checking')
})

test('WebRTC status distinguishes unavailable, warning, and safe results', () => {
  const base = {
    localIps: [],
    publicIps: [],
    candidatesCount: 0,
    statusMessage: '',
  }

  assert.equal(
    getWebRtcStatus({ ...base, supported: false, leaking: false }, false),
    'unavailable',
  )
  assert.equal(
    getWebRtcStatus({ ...base, supported: true, leaking: true }, false),
    'warning',
  )
  assert.equal(
    getWebRtcStatus({ ...base, supported: true, leaking: false }, false),
    'safe',
  )
})

test('copy shortcut does not override standard copy or selected text', () => {
  assert.equal(shouldHandleCopyShortcut({ key: 'c' }), true)
  assert.equal(shouldHandleCopyShortcut({ key: 'c', ctrlKey: true }), false)
  assert.equal(shouldHandleCopyShortcut({ key: 'c', metaKey: true }), false)
  assert.equal(shouldHandleCopyShortcut({ key: 'c', hasSelection: true }), false)
  assert.equal(shouldHandleCopyShortcut({ key: 'c', targetIsEditable: true }), false)
})
