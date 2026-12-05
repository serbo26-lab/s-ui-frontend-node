import { expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { schema, protocolSchemas, proxyFields } from './schema'

it('retains all reviewed field descriptors and ordering after sharing definitions', () => {
  expect(createHash('sha256').update(JSON.stringify(schema)).digest('hex')).toBe('f549127f119b208bfaea57695eec1729946b1bbe3053a6b452e5c0e93a1d210b')
  expect(Object.keys(protocolSchemas)).toHaveLength(28)
  for (const type of Object.keys(protocolSchemas)) {
    expect(proxyFields(type)[0]?.choices).toContain(type)
    expect(proxyFields(type).every(field => field.key && field.kind)).toBe(true)
  }
})
