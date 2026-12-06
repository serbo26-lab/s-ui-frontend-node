import { expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { schema, protocolSchemas, proxyFields } from './schema'

it('keeps the reviewed catalog identity and separates network and service choices', () => {
  expect(createHash('sha256').update(JSON.stringify(schema)).digest('hex')).toBe('443af2a63e6e063f475b5294d7641c668d52a35b9cde8d66bfc623cbf1b12c43')
  expect(Object.keys(protocolSchemas)).toHaveLength(28)
  for (const type of Object.keys(protocolSchemas)) {
    expect(proxyFields(type)[0]?.choices).toContain(type)
    expect(proxyFields(type).every(field => field.key && field.kind)).toBe(true)
  }
})

it('matches transport implementations and active source field representations', () => {
  expect(proxyFields('trojan')[0]?.choices).not.toContain('reject')
  expect(proxyFields('direct')[0]?.choices).toEqual(['direct', 'dns', 'reject', 'rematch'])
  expect(schema.TrojanOption?.find(field => field.key === 'network')?.choices).toEqual(['tcp', 'ws', 'grpc'])
  expect(schema.VmessOption?.find(field => field.key === 'network')?.choices).toEqual(['tcp', 'ws', 'grpc', 'http', 'h2', 'mkcp', 'kcp', 'mekya'])
  expect(schema.RawTun?.some(field => field.key === 'inet4-address')).toBe(false)
  expect(schema.RawConfig?.some(field => field.key === 'global-client-fingerprint')).toBe(false)
  expect(schema.RawSniffingConfig?.find(field => field.key === 'override-destination')?.kind).toBe('boolean')
  expect(schema.Group?.find(field => field.key === 'tolerance')?.sourceType).toBe('uint16')
})
