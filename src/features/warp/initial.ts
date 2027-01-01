import { packetValue, randomLimit, singleLine, tagBytes } from './packets'
import { numeric, type Options } from './types'
import { asciiName, generatorDraft, generatorFor, generatorMode, generatorProblem, renewGenerator, type GeneratorAction } from './generators'

export const modes = ['standard', 'quic', 'hybrid', 'dns', 'stun', 'random', 'manual'] as const

export function savedQuicDomain(o: Options) {
  if (!o.i1_mode || o.i1_mode === 'quic' || o.i1_mode === 'standard') return o.domain
  return o.saved_quic_domain ?? ''
}

export function initialDraft(o: Options, generators: string[] = []) {
  const g = o.i1_generator
  const legacy = o.i1_mode ?? (o.custom_initial ? 'quic' : 'standard')
  const mode = g ? generatorMode(g) : legacy
  const dns = g?.kind === 'dns_edns0' ? g : undefined
  const fields = generatorDraft(o)
  // Seed unused modes only. Opening a saved plain DNS or STUN profile must preserve it.
  if (mode !== 'dns') fields.edns = generators.includes('dns_edns0')
  if (mode !== 'stun' && !o.i1_software && generators.some(key => key.startsWith('stun_'))) fields.attribute = 'none'
  return {
    ...fields,
    mode,
    quic: savedQuicDomain(o) || (mode === 'quic' ? '' : 'example.com'),
    dns: dns?.domain ?? (mode === 'dns' ? o.domain : 'example.com'),
    query: dns?.query ?? o.i1_query ?? 'A',
    software: o.i1_software ?? '',
    size: o.i1_size ?? 64,
    manual: o.i1_mode === 'manual' ? o.i1 ?? '' : '',
    regenerate: false,
  }
}
export type InitialDraft = ReturnType<typeof initialDraft>

// Only these I1 formats have a corresponding default for the optional packets.
export function packetDefault(draft: InitialDraft) {
  switch (draft.mode) {
    case 'standard': return 'disabled'
    case 'sip': return 'standard'
    case 'dns': return draft.edns ? 'standard' : undefined
    case 'stun':
      if (draft.attribute === 'priority' || draft.attribute === 'fingerprint') return 'disabled'
      if (draft.attribute === 'none') return 'standard'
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
  const problem = generatorProblem(draft)
  if (problem) return problem
  const mode = draft.mode
  if (mode === 'dns' || mode === 'quic') {
    if (!asciiName(draft[mode])) return 'domain'
  } else if (mode === 'stun' && draft.attribute === 'software') {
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

export function setInitial(o: Options, draft: InitialDraft): GeneratorAction | undefined {
  const next = generatorFor(draft)
  const previous = o.i1_generator
  if (!o.initial && (next || previous)) return
  // The server restores QUIC from its own copy of the saved profile.
  delete o.saved_quic
  delete o.saved_quic_domain
  const mode = draft.mode
  if (!o.initial && mode === 'manual' && initialProblem(draft, o)) return
  const renew = draft.regenerate && renewGenerator(draft, o)
  delete o.i1_generator
  if (next) {
    Object.assign(o, { custom_initial: false, domain: '', i1_mode: 'manual', i1_generator: next })
    delete o.i1
    delete o.i1_query
    delete o.i1_size
    delete o.i1_software
    return renew ? 'regenerate' : 'set'
  }
  if (mode !== 'sip') setLegacy(o, draft, mode)
  if (previous) return 'clear'
}

function setLegacy(o: Options, draft: InitialDraft, mode: typeof modes[number]) {
  o.custom_initial = mode === 'quic'
  o.domain = initialDomain(mode, draft, o)
  o.i1_mode = mode
  o.i1_query = mode === 'dns' ? draft.query : undefined
  o.i1_software = mode === 'stun' && draft.attribute === 'software' ? draft.software.trim() : undefined
  o.i1_size = mode === 'random' && numeric(draft.size, 1, 1350) ? Number(draft.size) : undefined
  o.i1 = mode === 'manual' ? packetValue(draft.manual) : undefined
}
