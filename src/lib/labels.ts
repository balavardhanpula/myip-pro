import type { Metrics } from './metrics.ts'
import { ORIGIN } from './routes.ts'

/** User-facing name for a test mode. Stored values stay unchanged. */
export function modeLabel(mode: Metrics['mode'] | string | undefined) {
  return mode === 'Advanced'
    ? 'Full test'
    : mode === 'Latency'
      ? 'Latency only'
      : 'Lookup'
}

export function grade(score: number) {
  return score >= 80
    ? 'Excellent'
    : score >= 60
      ? 'Good'
      : score >= 40
        ? 'Fair'
        : 'Limited'
}

/** Loaded latency shown the same way everywhere: "79 ms (+49)". */
export function loadedText(
  loaded: number | null | undefined,
  idle: number | null,
) {
  if (loaded == null) return '—'
  if (idle == null) return loaded + ' ms'
  return loaded + ' ms (+' + Math.max(0, loaded - idle) + ')'
}

/** Public address shown on shared images. */
export const SITE = new URL(ORIGIN).host
