import type { Field, Kind } from './schema'

export function numberValue(field: Field | undefined, input: unknown): number | undefined {
  if (input === '' || input === null || input === undefined) return undefined
  const value = Number(input)
  if (!Number.isFinite(value)) return undefined
  const type = field?.sourceType ?? ''
  if (/^u?int(?:8|16|32|64)?$/.test(type) && !Number.isSafeInteger(value)) return undefined
  if (type.startsWith('uint') && value < 0) return undefined
  const bits = /^u?int(8|16|32)$/.exec(type)?.[1]
  if (bits) {
    const unsigned = type.startsWith('u'), max = 2 ** (Number(bits) - (unsigned ? 0 : 1)) - 1
    if (value > max || value < (unsigned ? 0 : -max - 1)) return undefined
  }
  if (field?.key === 'port' && (value < 0 || value > 65535 || !Number.isInteger(value))) return undefined
  return value
}

function valueKind(source: string): Kind | undefined {
  if (source === 'OverrideExpr') return 'string'
  if (source.startsWith('[]')) return 'list'
  if (/^(?:string|netip\.(?:Addr|Prefix))$/.test(source)) return 'string'
  if (/^u?int(?:8|16|32|64)?$/.test(source)) return 'number'
  if (source === 'bool' || source === '*bool') return 'boolean'
  if (source.startsWith('map[') || /^[A-Z]\w+$/.test(source)) return 'map'
  return undefined
}

export function itemKinds(field: Field | undefined, all: Kind[]): Kind[] {
  if (field?.sourceType === '[]LC.Tunnel') return all.filter(kind => kind === 'string' || kind === 'map')
  return all
}

export function collectionField(field: Field | undefined, key: string): Field | undefined {
  const source = field?.sourceType ?? ''
  const type = source.startsWith('[]') ? source.slice(2) : /^map\[string\](.+)$/.exec(source)?.[1]
  if (!type) return undefined
  const kind = valueKind(type)
  if (!kind) return undefined
  return { key, kind, sourceType: type, ...(kind === 'list' ? { itemKind: valueKind(type.slice(2)) } : {}) }
}
