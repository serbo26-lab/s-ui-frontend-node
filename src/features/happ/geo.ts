import { lists, type Profile } from './profile'

// Xray's GeoSiteList and GeoIPList both use repeated field 1. Only read
// the tag (field 1 of each entry), skipping domain lists and IP ranges.
export function geoTags(bytes: Uint8Array, kind: 'geosite' | 'geoip') {
  const tags = new Set<string>()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let offset = 0
  function uint(end: number) {
    let n = 0
    for (let shift = 0; shift <= 28 && offset < end; shift += 7) {
      const byte = bytes[offset++]
      n += (byte & 127) * 2 ** shift
      if (byte < 128) return n
    }
    throw new Error('varint')
  }
  function limit(end: number) {
    const length = uint(end)
    if (offset + length > end) throw new Error('length')
    return offset + length
  }
  function name(end: number) {
    while (offset < end) {
      const field = uint(end)
      if (field === 10) {
        const last = limit(end)
        const tag = decoder.decode(bytes.subarray(offset, last))
        if (!tag || tag.length > 256 || /[\s/:\p{Cc}]/u.test(tag)) throw new Error('tag')
        return kind + ':' + tag.toLowerCase()
      }
      if (field % 8 === 2) offset = limit(end)
      else if (field % 8 === 0) uint(end)
      else throw new Error('field')
    }
    throw new Error('entry')
  }
  while (offset < bytes.length) {
    if (uint(bytes.length) !== 10 || tags.size >= 30000) throw new Error('list')
    const end = limit(bytes.length)
    tags.add(name(end))
    offset = end
  }
  if (!tags.size) throw new Error('empty')
  return Array.from(tags).sort((a, b) => a.localeCompare(b))
}

export function missingCategories(profile: Profile, tags: Record<'geosite' | 'geoip', string[]>) {
  const absent = new Set<string>()
  const known = new Set([...tags.geosite, ...tags.geoip])
  for (const [sites, ips] of Object.values(lists)) {
    if (tags.geosite.length) check(profile[sites], 'geosite:')
    if (tags.geoip.length) check(profile[ips], 'geoip:')
  }
  return Array.from(absent)

  function check(values: string[], prefix: string) {
    for (const value of values) {
      if (value.startsWith(prefix) && !known.has(value.toLowerCase())) absent.add(value)
    }
  }
}
