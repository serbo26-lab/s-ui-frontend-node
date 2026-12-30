import { packetValue, randomLimit, singleLine, tagBytes } from './packets'
import { numeric, type Options } from './types'

export const modes = ['standard', 'quic', 'hybrid', 'dns', 'stun', 'random', 'manual'] as const

export function savedQuicDomain(o: Options) {
  if (!o.i1_mode || o.i1_mode === 'quic' || o.i1_mode === 'standard') return o.domain
  return o.saved_quic_domain ?? ''
}

export function initialDraft(o: Options) {
  const mode = o.i1_mode ?? (o.custom_initial ? 'quic' : 'standard')
  return {
    mode,
    quic: savedQuicDomain(o),
    dns: mode === 'dns' ? o.domain : '',
    query: o.i1_query ?? 'A',
    software: o.i1_software ?? '',
    size: o.i1_size ?? 64,
    manual: mode === 'manual' ? o.i1 ?? '' : '',
    regenerate: false,
  }
}
export type InitialDraft = ReturnType<typeof initialDraft>

function domainValid(value: string) {
  const name = value.trim().replace(/[。．｡]/g, '.').replace(/\.$/, '')
  if (!name.includes('.') || !/^[\p{L}\p{N}\p{M}.-]+$/u.test(name) || /^[\d.]+$/.test(name)) return false
  try {
    const ascii = new URL('https://' + name + '.invalid/').hostname.slice(0, -8)
    return ascii.length <= 253 && ascii.split('.').every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
  } catch {
    return false
  }
}

export function manualBytes(input: string, limit: number) {
  const value = packetValue(input)
  if (!singleLine(value) || !value.endsWith('>')) return 0
  let bytes = 0
  let timestamp = false
  for (const part of value.slice(0, -1).split('>')) {
    if (part === '<t' && !timestamp) {
      bytes += limit === 1000 ? 8 : 4
      timestamp = true
    } else {
      const size = tagBytes(part + '>')
      if (!size || (part.startsWith('<r') && size > limit)) return 0
      bytes += size
    }
    if (bytes > 1350) return 0
  }
  return bytes
}

export function initialProblem(draft: InitialDraft, o: Options) {
  const mode = draft.mode
  if (mode === 'dns' || mode === 'quic') {
    if (!domainValid(draft[mode])) return 'domain'
  } else if (mode === 'stun') {
    if (!singleLine(draft.software) || [...draft.software].length > 127) return 'initial_software'
  } else if (mode === 'random' && !numeric(draft.size, 1, randomLimit(o))) {
    return 'initial_size'
  } else if (mode === 'manual' && !manualBytes(draft.manual, randomLimit(o))) {
    return 'initial_manual'
  }
}

function initialDomain(mode: InitialDraft['mode'], draft: InitialDraft, o: Options) {
  if (mode === 'dns' || mode === 'quic') return draft[mode].trim()
  // Preserve an inactive domain saved by the original QUIC editor.
  if (mode === 'standard' && !o.i1_mode) return o.domain
  return ''
}

export function setInitial(o: Options, draft: InitialDraft) {
  // The server restores QUIC from its own copy of the saved profile.
  delete o.saved_quic
  delete o.saved_quic_domain
  const mode = draft.mode
  if (!o.initial && mode === 'manual' && initialProblem(draft, o)) return
  o.custom_initial = mode === 'quic'
  o.domain = initialDomain(mode, draft, o)
  o.i1_mode = mode
  o.i1_query = mode === 'dns' ? draft.query : undefined
  o.i1_software = mode === 'stun' ? draft.software.trim() : undefined
  o.i1_size = mode === 'random' && numeric(draft.size, 1, 1350) ? Number(draft.size) : undefined
  o.i1 = mode === 'manual' ? packetValue(draft.manual) : undefined
}
