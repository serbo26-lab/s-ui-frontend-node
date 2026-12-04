import { expect, it } from 'vitest'
import { nodeWebsiteMode } from './nodeWebsite'

it('offers native ShadowTLS website fallback only for versions 2 and 3', () => {
  for (const version of [undefined, 0, 1, 4]) {
    expect(nodeWebsiteMode('shadowtls', { version })).toBe('')
  }
  for (const version of [2, 3]) {
    expect(nodeWebsiteMode('shadowtls', { version, detour: 'inner-vless' })).toBe('shadowtls')
  }
})

it('does not present unsupported raw protocols or obfuscated UDP as websites', () => {
  for (const protocol of ['tuic', 'hysteria', 'anytls', 'shadowsocks', 'snell', 'vmess']) {
    expect(nodeWebsiteMode(protocol, { tls: { enabled: true } })).toBe('')
  }
  expect(nodeWebsiteMode('hysteria2', { tls: { enabled: true }, obfs: { type: 'salamander' } })).toBe('')
  expect(nodeWebsiteMode('hysteria2', { tls: { enabled: true } })).toBe('hysteria2')
})

it('keeps native TLS controls for policies which nginx does not implement', () => {
  const options = { tls: { enabled: true, client_certificate: ['certificate'] }, transport: { type: 'ws' } }
  expect(nodeWebsiteMode('vless', options)).toBe('')
  expect(nodeWebsiteMode('vless', { ...options, tls: { enabled: true } })).toBe('ws')
  expect(nodeWebsiteMode('vless', { tls: { enabled: true, reality: { enabled: true } } })).toBe('reality')
})

it.each(['ws', 'httpupgrade', 'http', 'grpc'])('keeps native REALITY fallback with %s transport', type => {
  expect(nodeWebsiteMode('vless', { tls: { enabled: true, reality: { enabled: true } }, transport: { type } })).toBe('reality')
})

it('does not offer REALITY fallback on a QUIC transport', () => {
  expect(nodeWebsiteMode('vless', { tls: { enabled: true, reality: { enabled: true } }, transport: { type: 'quic' } })).toBe('')
})

it.each(['GET', 'HEAD'])('preserves a native root HTTP listener using %s', method => {
  const options = { tls: { enabled: true }, transport: { type: 'http', path: '/', method } }
  expect(nodeWebsiteMode('vless', options)).toBe('')
  expect(nodeWebsiteMode('vless', { ...options, transport: { ...options.transport, path: '/connect' } })).toBe('http')
})
