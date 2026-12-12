import { Gauge, Activity, ShieldCheck, ChevronRight } from 'lucide-react'
import type { Score } from '../lib/scores'
import { grade } from '../lib/labels'

type Item = {
  id: string
  label: string
  icon: typeof Gauge
  score: Score
  open: () => void
  action: string
}

function Ring({ value }: { value: number | null }) {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" className="miniRing">
      <circle cx="22" cy="22" r="18" />
      {value != null && (
        <circle
          cx="22"
          cy="22"
          r="18"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - value}
        />
      )}
    </svg>
  )
}

/** Speed, Responsiveness and Privacy at a glance. */
export function ScoreSummary({
  speed,
  responsiveness,
  privacy,
  openSpeed,
  openPrivacy,
}: {
  speed: Score
  responsiveness: Score
  privacy: Score
  openSpeed: () => void
  openPrivacy: () => void
}) {
  const items: Item[] = [
    {
      id: 'speed',
      label: 'Speed',
      icon: Gauge,
      score: speed,
      open: openSpeed,
      action: 'Speed test',
    },
    {
      id: 'resp',
      label: 'Responsiveness',
      icon: Activity,
      score: responsiveness,
      open: openSpeed,
      action: 'Speed test',
    },
    {
      id: 'privacy',
      label: 'Privacy',
      icon: ShieldCheck,
      score: privacy,
      open: openPrivacy,
      action: 'Privacy checks',
    },
  ]
  return (
    <section className="scores" aria-label="Summary scores">
      {items.map(({ id, label, icon: Icon, score, open, action }) => (
        <button
          key={id}
          className="scoreTile"
          data-grade={score.value == null ? 'none' : grade(score.value)}
          onClick={open}
          aria-label={
            label +
            ': ' +
            (score.value == null
              ? score.note
              : score.value + ' out of 100, ' + grade(score.value)) +
            '. Open ' +
            action
          }
        >
          <span className="scoreRingWrap">
            <Ring value={score.value} />
            <strong>{score.value ?? '—'}</strong>
          </span>
          <span className="scoreText">
            <span className="scoreLabel">
              <Icon aria-hidden="true" />
              {label}
              {score.value != null && <b>{grade(score.value)}</b>}
            </span>
            <small>{score.note}</small>
          </span>
          <ChevronRight aria-hidden="true" className="chev" />
        </button>
      ))}
    </section>
  )
}
