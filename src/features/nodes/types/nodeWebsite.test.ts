import { expect, it } from 'vitest'
import { nodeWebsiteMode } from './nodeWebsite'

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
