import type { DeviceInfo } from './fetchNetworkInfo'

function detectBrowser(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Microsoft Edge'
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera'
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome'
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari'
  if (/Firefox\//i.test(ua)) return 'Firefox'
  return 'Browser'
}

function detectOs(ua: string, platform: string): string {
  if (/Windows NT 10/i.test(ua)) return 'Windows 10/11'
  if (/Windows NT 6\.3/i.test(ua)) return 'Windows 8.1'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac OS X/i.test(ua)) {
    const match = ua.match(/Mac OS X (\d+[._]\d+)/i)
    return match ? `macOS ${match[1].replace('_', '.')}` : 'macOS'
  }
  if (/Android/i.test(ua)) {
    const match = ua.match(/Android (\d+(\.\d+)?)/i)
    return match ? `Android ${match[1]}` : 'Android'
  }
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS'
  if (/Linux/i.test(ua) || /Linux/i.test(platform)) return 'Linux'
  if (platform) return platform
  return 'Unknown OS'
}

export function getDeviceInfo(): DeviceInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: 'Server Environment',
      browser: 'Unknown',
      os: 'Unknown',
      screen: 'Unknown',
      language: 'en',
      languages: 'en',
      platform: 'Unknown',
      timezone: 'UTC',
      touchSupport: false,
    }
  }

  const ua = navigator.userAgent
  const platform = navigator.platform || 'Unknown'
  const width = window.screen.width
  const height = window.screen.height
  const dpr = window.devicePixelRatio || 1

  const nav = navigator as Navigator & {
    deviceMemory?: number
  }

  const touchSupport = 'ontouchstart' in window || navigator.maxTouchPoints > 0

  return {
    userAgent: ua,
    browser: detectBrowser(ua),
    os: detectOs(ua, platform),
    screen: `${width} × ${height} (${dpr}x DPR)`,
    language: navigator.language || 'Unknown',
    languages: navigator.languages?.join(', ') || navigator.language || 'Unknown',
    platform,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown',
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: nav.deviceMemory ? `${nav.deviceMemory} GB` : undefined,
    touchSupport,
  }
}
