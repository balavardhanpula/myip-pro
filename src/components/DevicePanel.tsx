import { Monitor } from 'lucide-react'
import type { DeviceInfo } from '../lib/fetchNetworkInfo'
import { InfoCard, MetaList, MetaRow } from './InfoCard'

type DevicePanelProps = {
  device: DeviceInfo
  className?: string
}

export function DevicePanel({ device, className }: DevicePanelProps) {
  return (
    <InfoCard
      title="Hardware & Browser Telemetry"
      icon={<Monitor size={16} strokeWidth={1.75} />}
      dense
      className={className}
    >
      <MetaList>
        <MetaRow label="Browser" value={device.browser} />
        <MetaRow label="OS Platform" value={device.os} />
        <MetaRow label="Display Resolution" value={device.screen} mono />
        {device.hardwareConcurrency ? (
          <MetaRow label="CPU Logic Cores" value={`${device.hardwareConcurrency} Cores`} mono />
        ) : null}
        {device.deviceMemory ? (
          <MetaRow label="RAM Capacity" value={device.deviceMemory} mono />
        ) : null}
        <MetaRow label="Touch Screen" value={device.touchSupport ? 'Supported' : 'No Touch'} />
        <MetaRow label="System Timezone" value={device.timezone} mono />
      </MetaList>
      <div className="mt-4 border-t border-line pt-3">
        <p className="text-[10px] font-semibold tracking-wider text-mute uppercase">User Agent String</p>
        <p className="mt-1 font-mono text-[11px] leading-relaxed text-mute break-all bg-soft/50 p-2 rounded-lg border border-line/60">
          {device.userAgent}
        </p>
      </div>
    </InfoCard>
  )
}
