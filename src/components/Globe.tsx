import { MapPin } from 'lucide-react'

type GlobeProps = {
  latitude: number | null
  longitude: number | null
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function Globe({ latitude, longitude }: GlobeProps) {
  const hasLocation = latitude != null && longitude != null
  const markerX = hasLocation ? 12 + clamp((longitude + 180) / 360, 0, 1) * 76 : 50
  const markerY = hasLocation ? 12 + clamp((90 - latitude) / 180, 0, 1) * 76 : 50

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[290px]" role="img" aria-label={
      hasLocation
        ? `Approximate routing location at ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`
        : 'Routing location radar waiting for coordinates'
    }>
      <div className="absolute inset-[7%] rounded-full bg-accent/5 shadow-[0_0_55px_var(--glow)]" />
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 h-full w-full overflow-visible text-accent"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="radar-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.14" />
            <stop offset="75%" stopColor="currentColor" stopOpacity="0.03" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <clipPath id="radar-sphere">
            <circle cx="50" cy="50" r="38" />
          </clipPath>
        </defs>

        <circle cx="50" cy="50" r="41" fill="url(#radar-glow)" stroke="currentColor" strokeOpacity="0.2" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.7" />
        <g clipPath="url(#radar-sphere)" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="0.5">
          <ellipse cx="50" cy="50" rx="18" ry="38" />
          <ellipse cx="50" cy="50" rx="31" ry="38" />
          <ellipse cx="50" cy="50" rx="38" ry="14" />
          <ellipse cx="50" cy="50" rx="38" ry="27" />
          <path d="M12 50h76M50 12v76" strokeOpacity="0.32" />
          <path d="M18 28c10 6 18 2 25 7s12 0 20 4 13 3 19 9M20 64c8-5 15-3 22 2s14 2 20-2 12-2 18 3" strokeOpacity="0.38" />
        </g>
        <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeDasharray="1.5 4" strokeOpacity="0.18" />
      </svg>

      {hasLocation ? (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${markerX}%`, top: `${markerY}%` }}
          aria-hidden="true"
        >
          <span className="absolute inset-1 animate-ping rounded-full bg-accent/50" />
          <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-accent/60 bg-elevated/90 text-accent shadow-[0_0_22px_var(--glow)] backdrop-blur">
            <MapPin size={15} strokeWidth={2.25} />
          </span>
        </div>
      ) : null}

      <div className="absolute bottom-[8%] left-1/2 -translate-x-1/2 rounded-full border border-line bg-elevated/80 px-3 py-1 font-mono text-[10px] text-mute backdrop-blur">
        {hasLocation ? `${latitude.toFixed(2)} / ${longitude.toFixed(2)}` : 'Awaiting signal'}
      </div>
    </div>
  )
}
