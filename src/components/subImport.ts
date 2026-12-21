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
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !/[\s\\]/.test(value)
  } catch {
    return false
  }
}
