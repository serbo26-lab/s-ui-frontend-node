import { lists, type Profile } from './profile'

export type GeoKind = 'geosite' | 'geoip'

export const geoSources = {
  Loyalsoldier: (kind: GeoKind) => `https://github.com/Loyalsoldier/v2ray-rules-dat/releases/latest/download/${kind}.dat`,
  RunetFreedom: (kind: GeoKind) => `https://raw.githubusercontent.com/runetfreedom/russia-blocked-${kind}/release/${kind}.dat`,
}

export function geoSource(kind: GeoKind, url: string) {
  if (!url) return 'app'
  for (const [label, address] of Object.entries(geoSources)) {
    if (address(kind) === url) return label
  }
  return 'custom'
}

// GeoSiteList and GeoIPList use the same envelope. Read a window around
// each tag and seek past the lists of domains or networks, even for large files.
export async function geoTags(file: Blob, kind: GeoKind) {
  if (!file.size || file.size > 128 * 1024 * 1024) throw new Error('size')
  const tags = new Set<string>()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let offset = 0
  let start = 0
  let chunk: Uint8Array = new Uint8Array()
  async function read(length: number) {
    if (offset + length > start + chunk.length) {
      start = offset
      chunk = new Uint8Array(await file.slice(start, start + 128 * 1024).arrayBuffer())
      if (chunk.length < length) throw new Error('truncated')
    }
    return chunk.subarray(offset - start, offset - start + length)
  }
  async function uint(end: number) {
    const bytes = await read(Math.min(5, end - offset))
    let n = 0
    for (const [i, byte] of bytes.entries()) {
      n += (byte & 127) * 2 ** (7 * i)
      offset++
      if (byte < 128) return n
    }
    throw new Error('varint')
  }
  async function limit(end: number) {
    const length = await uint(end)
    if (offset + length > end) throw new Error('length')
    return offset + length
  }
  async function name(end: number) {
    for (let i = 0; i < 32 && offset < end; i++) {
      const field = await uint(end)
      if (field === 10) {
        const last = await limit(end)
        if (last - offset > 1024) throw new Error('length')
        const tag = decoder.decode(await read(last - offset))
        if (!tag || tag.length > 256 || /[\s/:\p{Cc}]/u.test(tag)) throw new Error('tag')
        return kind + ':' + tag.toLowerCase()
      }
      if (field % 8 === 2) offset = await limit(end)
      else if (field % 8 === 0) await uint(end)
      else throw new Error('field')
    }
    throw new Error('entry')
  }
  let count = 0
  while (offset < file.size) {
    count++
    if (count > 30000 || await uint(file.size) !== 10) throw new Error('list')
    const end = await limit(file.size)
    tags.add(await name(end))
    offset = end
  }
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
