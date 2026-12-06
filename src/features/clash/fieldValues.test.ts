import { expect, it } from 'vitest'
import { collectionField, numberValue } from './fieldValues'
import type { Field } from './schema'

const number = (sourceType: string, key = 'value'): Field => ({ key, kind: 'number', sourceType })
it('respects integer precision, signedness and bounded integer fields', () => {
  for (const input of ['1.5', '9007199254740993', 'Infinity', '']) expect(numberValue(number('int'), input)).toBeUndefined()
  expect(numberValue(number('int64'), '-1')).toBe(-1)
  expect(numberValue(number('uint32'), '-1')).toBeUndefined()
  expect(numberValue(number('uint8'), '256')).toBeUndefined()
  expect(numberValue(number('uint16'), '65535')).toBe(65535)
  expect(numberValue(number('uint16'), '65536')).toBeUndefined()
  expect(numberValue(number('int', 'port'), '65536')).toBeUndefined()
  expect(numberValue(number('int', 'port'), '0')).toBe(0)
})
it('carries list element and dictionary value types into nested controls', () => {
  expect(collectionField({ key: 'reserved', kind: 'list', sourceType: '[]uint8' }, '0')).toEqual(number('uint8', '0'))
  expect(collectionField({ key: 'headers', kind: 'map', sourceType: 'map[string][]string' }, 'User-Agent')).toEqual({ key: 'User-Agent', kind: 'list', sourceType: '[]string', itemKind: 'string' })
  expect(collectionField({ key: 'sniff', kind: 'map', sourceType: 'map[string]RawSniffingConfig' }, 'HTTP')?.sourceType).toBe('RawSniffingConfig')
  expect(collectionField({ key: 'hosts', kind: 'map', sourceType: 'map[string]any' }, 'example.invalid')).toBeUndefined()
})
