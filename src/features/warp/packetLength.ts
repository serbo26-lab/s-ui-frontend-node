import type { Options } from './types'
import { manualBytes, type InitialDraft } from './initial'
import { randomLimit } from './packets'

function nameLength(value: string) {
  const name = value.trim().replace(/[。．｡]/g, '.').replace(/\.$/, '')
  return new URL('https://' + name + '.invalid/').hostname.length - '.invalid'.length
}

// The form calls this only after validation. DNS labels add two bytes to
// the dotted name. The SIP template uses both names twice and three fixed IDs.
export function packetLength(d: InitialDraft, o: Options) {
  switch (d.mode) {
    case 'manual': return manualBytes(d.manual, randomLimit(o))
    case 'random': return Number(d.size)
    case 'standard': return 1250
    case 'hybrid':
    case 'quic': return 1200
    case 'dns': return nameLength(d.dns) + 18 + (d.edns ? 11 : 0)
    case 'sip': return 226 + 2 * (nameLength(d.sipDomain) + nameLength(d.host)) + String(Number(d.port)).length
    case 'stun': {
      if (d.attribute === 'priority' || d.attribute === 'fingerprint') return 28
      const length = new TextEncoder().encode(d.software.trim()).length
      return d.attribute === 'none' || !length ? 20 : 24 + 4 * Math.ceil(length / 4)
    }
  }
}
