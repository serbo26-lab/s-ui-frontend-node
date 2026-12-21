export type BaseSettings = {
  subURI: string
  subDomain: string
  subShadowrocketIP: string
  subPort: string
  subPath: string
  subCertFile: string
  subKeyFile: string
}

export function previewBase(data: BaseSettings) {
  const scheme = data.subCertFile && data.subKeyFile ? 'https' : 'http'
  let host = data.subDomain.trim() || data.subShadowrocketIP.trim()
  const explicit = data.subURI.trim()
  if (!explicit && (!host || /[\\/?#@]/.test(host) || !/^[1-9]\d{0,4}$/.test(data.subPort))) return ''
  if (host.includes(':') && !host.startsWith('[')) host = '[' + host + ']'
  const raw = explicit || scheme + '://' + host + ':' + data.subPort + '/' + data.subPath.replace(/^\/+/, '')
  if (/[?#\\\s]/.test(raw)) return ''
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
