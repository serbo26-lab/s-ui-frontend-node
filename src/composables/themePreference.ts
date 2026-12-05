export const defaultTheme = 'nodes'

export function preferredTheme(storage: Pick<Storage, 'getItem'> = localStorage): string {
  const saved = storage.getItem('theme')
  return saved && ['light', 'dark', 'system', 'nodes'].includes(saved) ? saved : defaultTheme
}
