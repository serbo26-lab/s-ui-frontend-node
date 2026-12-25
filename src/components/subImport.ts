export const appNames = { clash: 'Clash Mi', happ: 'Happ', shadowrocket: 'Shadowrocket' } as const
export type AppKey = keyof typeof appNames
export const platforms = { android: 'Android', ios: 'iOS', windows: 'Windows', macos: 'macOS', linux: 'Linux' }
export type LinkKey = keyof typeof platforms | 'more' | 'us' | 'kz' | 'launch'
type Entry = Partial<Record<LinkKey, string>> & { disabled?: boolean }
type Catalog = Record<'happ' | 'clash', Entry> & { shadowrocket?: Entry }
const appKeys = Object.keys(appNames) as AppKey[]
export const shadowrocketLaunch = {
  direct: 'shadowrocket://add/{url}',
  june: 'shadowrocket://add/sub://{base64}?remarks={remarks}',
} as const

function isEntry(value: unknown): value is Entry {
  return typeof value === 'object' && value !== null && 'launch' in value &&
    typeof value.launch === 'string' && Object.entries(value).every(([key, field]) =>
      key === 'disabled' ? typeof field === 'boolean' : typeof field === 'string')
}

export function readImports(source: string): Catalog | undefined {
  try {
    const data = JSON.parse(source)
    if (!isEntry(data?.clash) || !isEntry(data?.happ)) return undefined
    if (Object.keys(data).some(key => !Object.hasOwn(appNames, key))) return undefined
    if ('shadowrocket' in data && !isEntry(data.shadowrocket)) return undefined
    return data
  } catch {
    // Don't replace a damaged catalog with UI defaults on an unrelated save.
    return undefined
  }
}

// A panel upgrade can supply a third app in defaults while the saved catalog
// still contains just two. Keep that value virtual until this app is edited.
export function importView(source: string, defaults: string) {
  const saved = readImports(source)
  if (!saved || saved.shadowrocket) return saved
  const extra = readImports(defaults)?.shadowrocket
  return extra ? { ...saved, shadowrocket: extra } : saved
}

export function availableApps(catalog?: Catalog) {
  return appKeys.filter(key => catalog?.[key])
}

export function updateImport(source: string, app: AppKey, change: Entry, defaults = '') {
  const catalog = app === 'shadowrocket' ? importView(source, defaults) : readImports(source)
  if (!catalog?.[app]) return source
  return JSON.stringify({ ...catalog, [app]: { ...catalog[app], ...change } })
}

export function validDownload(value: string) {
  if (!value) return true
  if (!/^https:\/\/[^/]/i.test(value) || /%(?![\da-f]{2})/i.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && url.port !== '0' && !/[\s\\{}<>"]/.test(value)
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
  if (app === 'shadowrocket') return pattern === shadowrocketLaunch.direct || pattern === shadowrocketLaunch.june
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

export function invalidApps(source: string, defaults = '') {
  const catalog = importView(source, defaults)
  if (!catalog) return appKeys
  return availableApps(catalog).filter(app => {
    const entry = catalog?.[app]
    return !entry || !validLaunch(app, entry.launch ?? '') ||
      Object.entries(entry).some(([field, link]) =>
        field !== 'launch' && field !== 'disabled' && (typeof link !== 'string' || !validDownload(link)))
  })
}

export function restoreApp(source: string, defaults: string, app: AppKey) {
  const original = readImports(defaults)
  const catalog = readImports(source)
  if (!original?.[app] || !catalog) return source
  catalog[app] = { ...original[app], disabled: catalog[app] ? catalog[app].disabled : original[app].disabled }
  return JSON.stringify(catalog)
}
