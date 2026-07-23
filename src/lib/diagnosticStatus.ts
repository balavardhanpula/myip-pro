import type { WebRtcResult } from './webrtcLeak'

export type WebRtcStatus = 'checking' | 'safe' | 'warning' | 'unavailable' | 'unknown'

export function getWebRtcStatus(
  result: WebRtcResult | null | undefined,
  scanning: boolean,
): WebRtcStatus {
  if (scanning) return 'checking'
  if (!result) return 'unknown'
  if (!result.supported) return 'unavailable'
  return result.leaking ? 'warning' : 'safe'
}

export function shouldHandleCopyShortcut(event: {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  targetIsEditable?: boolean
  hasSelection?: boolean
}): boolean {
  return (
    event.key.toLowerCase() === 'c' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.shiftKey &&
    !event.targetIsEditable &&
    !event.hasSelection
  )
}
