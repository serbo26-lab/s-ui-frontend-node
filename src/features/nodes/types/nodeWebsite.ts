export function nodeWebsiteMode(protocol: string, options: Record<string, unknown>): string {
  const tls = options.tls as Record<string, unknown> | undefined
  const reality = tls?.reality as { enabled?: boolean } | undefined
  const transport = options.transport as { type?: string; path?: string; method?: string } | undefined
  if (protocol === 'shadowtls' && !transport?.type && (options.version === 2 || options.version === 3)) return 'shadowtls'
  if (!tls?.enabled) return ''
  if (reality?.enabled) return protocol === 'vless' && transport?.type !== 'quic' ? 'reality' : ''
  if (protocol === 'hysteria2') {
    const obfs = options.obfs as { type?: string } | undefined
    return obfs?.type ? '' : 'hysteria2'
  }
  if (!['vless', 'vmess', 'trojan'].includes(protocol)) return ''
  if (transport?.type === 'http' && (!transport.path || transport.path === '/') && ['GET', 'HEAD'].includes(transport.method ?? '')) return ''
  return transportWebsiteMode(protocol, transport?.type, tls)
}

function transportWebsiteMode(protocol: string, transport: string | undefined, tls: Record<string, unknown>): string {
  if (transport && ['ws', 'httpupgrade', 'http', 'grpc'].includes(transport)) {
    return proxyTLSSupported(tls) ? transport : ''
  }
  return protocol === 'trojan' && !transport ? 'trojan' : ''
}

function proxyTLSSupported(tls: Record<string, unknown>): boolean {
  if ((tls.ech as { enabled?: boolean } | undefined)?.enabled) return false
  const keys = ['client_certificate', 'client_certificate_path', 'client_certificate_public_key_sha256', 'client_authentication', 'cipher_suites', 'curve_preferences']
  if (keys.some(key => {
    const value = tls[key]
    return Array.isArray(value) ? value.length > 0 : !!value
  })) return false
  return ['min_version', 'max_version'].every(key => {
    const value = tls[key]
    return value == null || value === '' || value === '1.2' || value === '1.3'
  })
}
