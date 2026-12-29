import { categoryIndex, type GeoKind, type GeoProvider } from './geo'

const base = 'https://raw.githubusercontent.com/serbo26-lab/s-ui-frontend-node/happ-geo/'
const hour = 3_600_000

function readTags(value: unknown, source: GeoProvider, kind: GeoKind) {
  if (!value || typeof value !== 'object' ||
    !('source' in value) || value.source !== source ||
    !('kind' in value) || value.kind !== kind || !('names' in value)) {
    throw new Error('Unexpected category source')
  }
  return categoryIndex(source, kind, value.names).names.map(name => kind + ':' + name)
}

function cachedIndex(key: string, source: GeoProvider, kind: GeoKind) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return
    const { saved, index } = JSON.parse(raw)
    const age = Date.now() - saved
    if (Number.isFinite(saved) && age >= 0 && age < 7 * 24 * hour) {
      return { tags: readTags(index, source, kind), stale: age >= 12 * hour }
    }
  } catch {
    // Storage may be disabled or contain an older format.
  }
}

export async function categorySuggestions(source: GeoProvider, kind: GeoKind, signal: AbortSignal) {
  const file = source + '-' + kind + '.json'
  const key = 'happ.geo.' + file
  const cached = cachedIndex(key, source, kind)
  if (cached && !cached.stale) return cached

  try {
    const response = await fetch(base + file, {
      signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    })
    if (!response.ok) throw new Error('Category list unavailable')
    const index: unknown = await response.json()
    const tags = readTags(index, source, kind)
    if (!signal.aborted) {
      try {
        localStorage.setItem(key, JSON.stringify({ saved: Date.now(), index }))
      } catch {
        // Suggestions still work in this dialog without a persistent cache.
      }
    }
    return { tags, stale: false }
  } catch {
    return cached ?? { tags: [], stale: false }
  }
}
