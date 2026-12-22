export const appNames = { clash: 'Clash Mi', happ: 'Happ' } as const
export type AppKey = keyof typeof appNames
export const platforms = { android: 'Android', ios: 'iOS', windows: 'Windows', macos: 'macOS', linux: 'Linux' }
export type LinkKey = keyof typeof platforms | 'more' | 'us' | 'kz' | 'launch'
type Entry = Partial<Record<LinkKey, string>> & { disabled?: boolean }
type Catalog = Record<AppKey, Entry>

export function readImports(source: string): Catalog | undefined {
  try {
    const data = JSON.parse(source)
    if (typeof data?.clash?.launch === 'string' && typeof data?.happ?.launch === 'string') return data
  } catch {
    // Don't replace a damaged catalog with UI defaults on an unrelated save.
  }
  return undefined
}

export function updateImport(source: string, app: AppKey, change: Entry) {
  const catalog = readImports(source)
  if (!catalog) return source
  return JSON.stringify({ ...catalog, [app]: { ...catalog[app], ...change } })
}

export function validDownload(value: string) {
  if (!value) return true
  if (!/^https:\/\/[^/]/i.test(value) || /%(?![\da-f]{2})/i.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && url.port !== '0' && !/[\s\\]/.test(value)
  } catch {
    return false
  }
}

function validOption(key: string, value: string) {
  switch (key) {
    case 'url': return value === '{encoded}'
    case 'overwrite': return value === 'true' || value === 'false'
    case 'name': {
      try {
        const label = decodeURIComponent(value.replaceAll('+', ' '))
        return !!label.trim() && !/[{}\r\n]/.test(label)
      } catch {
        return false
      }
    }
    default: return false
  }
}

export function validLaunch(app: AppKey, pattern: string) {
  if (app === 'happ') return pattern === 'happ://add/{url}'
  const prefix = 'clashmi://install-config?'
  if (!pattern.startsWith(prefix) || /[#\s\\]/.test(pattern)) return false
  const seen = new Set<string>()
  for (const pair of pattern.slice(prefix.length).split('&')) {
    const pos = pair.indexOf('=')
    const key = pair.slice(0, pos)
    if (pos < 1 || seen.has(key) || !validOption(key, pair.slice(pos + 1))) return false
    seen.add(key)
  }
  return seen.has('url')
}

export function invalidApps(source: string) {
  const catalog = readImports(source)
  return (Object.keys(appNames) as AppKey[]).filter(app => {
    const entry = catalog?.[app]
    return !entry || !validLaunch(app, entry.launch ?? '') ||
      Object.entries(entry).some(([field, link]) =>
        field !== 'launch' && field !== 'disabled' && (typeof link !== 'string' || !validDownload(link)))
  })
}

export function restoreApp(source: string, defaults: string, app: AppKey) {
  const original = readImports(defaults)
  if (!original) return source
  const catalog = readImports(source)
  if (!catalog) return defaults
  catalog[app] = { ...original[app], disabled: catalog[app].disabled }
  return JSON.stringify(catalog)
}
