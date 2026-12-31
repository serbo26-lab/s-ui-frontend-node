import type { Options } from './types'
import { manualBytes, type InitialDraft } from './initial'
import { randomLimit } from './packets'
import { asciiName, sipLength } from './generators'

// The form calls this only after validation. DNS labels add two bytes to
// the dotted name.
export function packetLength(d: InitialDraft, o: Options) {
  switch (d.mode) {
    case 'manual': return manualBytes(d.manual, randomLimit(o))
    case 'random': return Number(d.size)
    case 'standard': return 1250
    case 'hybrid':
    case 'quic': return 1200
    case 'dns': return asciiName(d.dns).length + 18 + (d.edns ? 11 : 0)
    case 'sip': return sipLength(d)
    case 'stun': {
      if (d.attribute === 'priority' || d.attribute === 'fingerprint') return 28
      const length = new TextEncoder().encode(d.software.trim()).length
      return d.attribute === 'none' || !length ? 20 : 24 + 4 * Math.ceil(length / 4)
    }
  }
}
