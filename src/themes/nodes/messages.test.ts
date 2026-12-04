import { describe, expect, it } from 'vitest'
import { nodesMessages } from './messages'

describe('NODES translations', () => {
  it.each(['en', 'fa', 'ru', 'vi', 'zhcn', 'zhtw'] as const)('has all message keys for %s', locale => {
    const messages = nodesMessages(locale)
    expect(Object.keys(messages)).toEqual(Object.keys(nodesMessages('en')))
    expect(Object.keys(messages.colors)).toEqual(Object.keys(nodesMessages('en').colors))
    expect(Object.values(messages).filter(value => typeof value === 'string').every(Boolean)).toBe(true)
    expect(Object.values(messages.colors).every(Boolean)).toBe(true)
  })
})
