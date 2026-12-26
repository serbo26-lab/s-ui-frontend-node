import { useI18n } from 'vue-i18n'
import Data from '@/store/modules/data'
import Nodes from '@/features/nodes/state/nodes'
import type { Permit } from './policy'

const filterReasons: Record<string, string> = {
  'filter.denied': 'denied',
  'filter.hop': 'missingHop',
  'filter.unused': 'unused',
  'filter.source': 'sourceDenied',
  'filter.target': 'target',
  'warp_only.unbound': 'unbound',
}

export function useLabels() {
  const { t, te } = useI18n()
  const data = Data()
  const nodes = Nodes()
  function sourceLabel(kind: string) {
    if (kind === 'warp') return 'WARP'
    if (kind === 'sub') return t('srFilter.subscription')
    if (['node', 'local', 'external', 'personal'].includes(kind)) return t('sr.' + kind)
    return ''
  }

  function source(value: string, personalId?: number) {
    const [kind, id, inbound] = value.split('.')
    if (kind === 'personal' && personalId) return sourceLabel(kind) + ' #' + personalId
    const node = kind === 'node' ? nodes.nodes.find(row => row.id === Number(id)) : undefined
    const local = kind === 'local' ? data.inbounds.find(row => row.id === Number(id)) : undefined
    const parts = [sourceLabel(kind), node?.name || local?.tag || (/^\d+$/.test(id ?? '') ? '#' + id : '')]
    if (kind === 'node' && inbound) {
      const row = nodes.inbounds.find(item => item.node_id === Number(id) && item.id === Number(inbound))
      parts.push(row?.display_name || row?.tag || (t('srFilter.inbound') + ' #' + inbound))
    }
    return parts.filter(Boolean).join(' · ')
  }

  function reason(code: string) {
    if (Object.hasOwn(filterReasons, code)) return t('srFilter.' + filterReasons[code])
    const [key, detail] = code.split('.')
    if (key === 'chain' && detail) {
      return t(['hop', 'hop_udp', 'awg', 'unavailable'].includes(detail) ? 'sr.chainRelay' : 'sr.chainTarget')
    }
    return /^[a-zA-Z]+$/u.test(key) && te('sr.' + key) ? t('sr.' + key) : t('sr.invalid')
  }

  function issue(value: string) {
    const [from, code] = value.split(':')
    if (!code) return reason(from)
    const label = /^(local|node|external|personal|sub|warp)(?:\.[0-9a-f]+){0,2}$/u.test(from) ? source(from) : ''
    return [label, reason(code)].filter(Boolean).join(' · ')
  }

  function role(rule: Permit) {
    const name = t('srFilter.' + rule.role)
    return rule.profile ? name + ' · WARP #' + rule.profile : name
  }

  function tls(value: string) {
    return value === 'none' || value === 'insecure' ? t('srFilter.' + value) : value.toUpperCase()
  }
  return { source, reason, issue, role, tls }
}
