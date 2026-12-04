/**
 * A short, readable device description from a browser's User-Agent string,
 * for the sessions list ("Safari on iPhone"). Only the common browsers and
 * systems are named; anything else is reported as unknown rather than guessed.
 */
export interface DeviceDescription {
  browser: string | null
  system: string | null
}

const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/\bEdgA?\//u, 'Edge'],
  [/\bSamsungBrowser\//u, 'Samsung Internet'],
  [/\bOPR\//u, 'Opera'],
  [/\b(?:Firefox|FxiOS)\//u, 'Firefox'],
  [/\b(?:Chrome|CriOS)\//u, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//u, 'Safari'],
]

const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/\biPhone\b/u, 'iPhone'],
  [/\biPad\b/u, 'iPad'],
  [/\bAndroid\b/u, 'Android'],
  [/\bCrOS\b/u, 'ChromeOS'],
  [/\bWindows NT\b/u, 'Windows'],
  [/\bMacintosh\b/u, 'macOS'],
  [/\bLinux\b/u, 'Linux'],
]

function firstMatch(text: string, table: readonly (readonly [RegExp, string])[]): string | null {
  return table.find(([pattern]) => pattern.test(text))?.[1] ?? null
}

export function describeDevice(userAgent: string | null | undefined): DeviceDescription {
  const text = userAgent ?? ''
  return { browser: firstMatch(text, BROWSERS), system: firstMatch(text, SYSTEMS) }
}
