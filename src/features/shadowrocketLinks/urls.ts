export type BaseSettings = {
  subURI: string
  subDomain: string
  subShadowrocketIP: string
  subPort: string
  subPath: string
  subCertFile: string
  subKeyFile: string
}

function directBase(data: BaseSettings) {
  // A partial TLS configuration is rejected by the server, never downgraded.
  if (!!data.subCertFile !== !!data.subKeyFile || !data.subPath.startsWith('/')) return ''
  let host = data.subDomain.trim() || data.subShadowrocketIP.trim()
  if (!host || /[\\/?#@]/.test(host) || !/^[1-9]\d{0,4}$/.test(data.subPort)) return ''
  if (host.includes(':') && !host.startsWith('[')) host = '[' + host + ']'
  const scheme = data.subCertFile ? 'https' : 'http'
  return scheme + '://' + host + ':' + data.subPort + data.subPath
}

export function previewBase(data: BaseSettings) {
  const raw = data.subURI.trim() || directBase(data)
  if (!/^https?:\/\/[^/]/i.test(raw) || /[?#\\\s]|%(?![\da-f]{2})/i.test(raw)) return ''
  try {
    const url = new URL(raw)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        ['0.0.0.0', '[::]'].includes(url.hostname) || url.port === '0') return ''
    const href = url.href
    let end = href.length
    while (end > 0 && href[end - 1] === '/') end--
    return href.slice(0, end) + '/'
  } catch {
    return ''
  }
}

export function fitsQR(value: string) {
  return new TextEncoder().encode(value).length <= 2200
}
