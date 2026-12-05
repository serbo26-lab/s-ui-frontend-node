import type { Mapping, Path } from './model'
import { scalarText } from './validationUtils'

function proxyFields(value: Mapping): string[] {
  const keys = ['server', 'port']
  if (['vless', 'vmess'].includes(scalarText(value.type))) keys.push('uuid')
  if (['trojan', 'hysteria2', 'anytls', 'ss'].includes(scalarText(value.type))) keys.push('password')
  const transports: Record<string, string> = { ws: 'ws-opts', grpc: 'grpc-opts', http: 'http-opts', h2: 'h2-opts', xhttp: 'xhttp-opts' }
  if (typeof value.network === 'string' && Object.hasOwn(transports, value.network)) keys.push(transports[value.network]!)
  return keys
}

function groupFields(value: Mapping): string[] {
  const keys = ['proxies', 'use', 'include-all-proxies']
  if (['url-test', 'fallback', 'load-balance'].includes(scalarText(value.type))) keys.push('url', 'interval')
  if (value.type === 'url-test') keys.push('tolerance')
  if (value.type === 'load-balance') keys.push('strategy')
  return keys
}

export function recommendedFields(path: Path, value: Mapping): string[] {
  if (path.length !== 2) return []
  if (path[0] === 'proxies') return proxyFields(value)
  if (path[0] === 'proxy-groups') return groupFields(value)
  if (!['rule-providers', 'proxy-providers'].includes(String(path[0]))) return []
  switch (value.type) {
    case 'http': return ['url', 'interval']
    case 'file': return ['path']
    case 'inline': return ['payload']
    default: return []
  }
}
