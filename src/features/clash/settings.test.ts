import { describe, expect, it } from 'vitest'
import { checkRawYaml, copySettings, settingsStamp } from './settings'
import { readDocument } from './model'

describe('constructor settings boundary', () => {
  const source = { subClashExt: '# keep\nrules: [MATCH,DIRECT]\n', subClashNoDefGrp: 'false', subClashSprtAll: 'true', subClashUdp: 'false' }

  it('edits a detached draft and preserves flags and exact raw text', () => {
    const draft = copySettings(source)
    expect(draft).toEqual(source)
    draft.subClashExt = 'rules: []\n'
    draft.subClashUdp = 'true'
    expect(source.subClashExt).toBe('# keep\nrules: [MATCH,DIRECT]\n')
    expect(source.subClashUdp).toBe('false')
    expect(settingsStamp(draft)).not.toBe(settingsStamp(source))
  })

  it('keeps valid raw YAML editable when its aliases exceed the visual model', () => {
    const recursive = 'custom: &x {self: *x}\nrules: []\n'
    expect(() => checkRawYaml(recursive)).not.toThrow()
    expect(() => readDocument(recursive)).toThrow()
    expect(() => checkRawYaml('')).not.toThrow()
    expect(() => checkRawYaml('# comment-only\n')).not.toThrow()
    expect(() => checkRawYaml('custom: 9007199254740993')).not.toThrow()
    expect(() => readDocument('custom: 9007199254740993')).toThrow()
  })

  it.each(['rules: [', '[]', 'true', 'mode: rule\nmode: global'])('rejects invalid or non-mapping source %s', input => {
    expect(() => checkRawYaml(input)).toThrow()
  })
})
