import { describe, expect, it, vi } from 'vitest'
import {
  changeLine, formatEntry, formatGroup, formatRule, insertLines, maxBytes, normalize, parseDocument,
  parseRule, preview, reconcile, removeLine, replaceSection, rows, sectionBody, splitFields, swapLines, updateLines,
} from './document'
import { inspect, policies } from './checks'
import { proposeBulk, proposeGroup, proposeRule } from './edit'

const inspectText = (source: string) => inspect(parseDocument(source), source)
const ruleEdit = { mode: 'rule' } as const
const groupEdit = { mode: 'group' } as const
const bulk = { mode: 'bulk' } as const
const rule = { type: 'DOMAIN', value: 'sample.test', target: 'PROXY', flags: [] }

describe('Shadowrocket physical document', () => {
  it('matches update-url whitespace and line endings with the publishing service', () => {
    const old = 'https://old.invalid/one#frag'
    const next = 'https://next.invalid/current'
    for (const w of ' \t\v\f\u0085\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff') {
      const raw = '\ufeff' + w + '[' + w + 'gEnErAl' + w + ']' + w + '# heading' + w + 'end\r\n' +
        w + 'Update-URL' + w + '=' + w + old + w + w + '// keep\n[Other]' + w + '\r\nupdate-url=leave'
      const doc = parseDocument(raw)
      expect(updateLines(doc)).toHaveLength(1)
      expect(inspect(doc, raw).map(i => i.code)).toContain('managed')
      expect(preview(doc, next)).toBe(raw.replace(old, next))
    }
    for (const end of ['', '\n', '\r\n', '\r']) {
      const raw = '[General]\u00a0\nupdate-url=' + old + '\u0085' + end
      expect(preview(parseDocument(raw), next)).toBe(raw.replace(old, next))
      expect(inspectText(raw).map(i => i.code)).not.toContain('badEol')
    }
    const raw = '[General]\n[ ]\nupdate-url=leave'
    expect(preview(parseDocument(raw), next)).toBe(raw)
  })

  it('flags update-url whitespace around empty values, duplicates and stray CRs', () => {
    for (const [bad, issue] of [
      ['\u00a0update-url=\u0085; empty', 'missing'],
      ['update-url=a\n\vupdate-url=b', 'multipleUpdates'],
      ['update-url=a\rb', 'badEol'],
      ['update-url=a\r\r\n', 'badEol'],
    ]) expect(inspectText('[General]\n' + bad).map(i => i.code)).toContain(issue)
  })

  it('limits publication to one active field in [General], preserving comments, DNS and other sections', () => {
    const source = '\uFEFF# note\r\n[geNeral] ; heading\r\n; update-url = old\n' +
      'dns-server = https://dns.invalid/lookup#no-h3, 192.0.2.1\r\n' +
      '  UpDate-URL\t = \thttps://old.invalid/one?x=3  // comment\r\n' +
      '[More]\nupdate-url = unchanged\n[General]\nunfamiliar = "x, # comment"\n'
    const doc = parseDocument(source)
    expect(updateLines(doc)).toHaveLength(1)
    expect(preview(doc, 'https://next.invalid/current.conf')).toBe(source.replace('https://old.invalid/one?x=3', 'https://next.invalid/current.conf'))
    expect(rows(doc, 'general')[0].entry?.value).toBe('https://dns.invalid/lookup#no-h3, 192.0.2.1')
    expect(inspect(doc, source).map(i => i.code)).toEqual(['managed', 'extensions'])
    expect(preview(parseDocument('[Rule]\nFINAL,PROXY'), 'ignored')).toBe('[Rule]\nFINAL,PROXY')
  })

  it('retains the adjacent section and exact line endings when editing one repeated block', () => {
    const source = '\uFEFF[Host]\r\nsample.test = 192.0.2.1\r\n# note\r\n[Host]\nother.test = 192.0.2.2'
    const doc = parseDocument(source)
    const body = sectionBody(doc, 0)
    expect(body).toBe('sample.test = 192.0.2.1\r\n# note\r\n')
    expect(replaceSection(doc, 0, body)).toBe(source)
    expect(replaceSection(doc, 3, 'changed')).toBe(source.replace('other.test = 192.0.2.2', 'changed'))
    expect(replaceSection(doc, 0, '')).toBe('\uFEFF[Host]\r\n[Host]\nother.test = 192.0.2.2')
    expect(replaceSection(doc, 0, 'changed')).toContain('changed\r\n[Host]')
  })

  it('recognizes comments on a section header and excludes commented update-url directives', () => {
    const source = '[general]# note\n# update-url=x\nUPDATE-URL = https://old.invalid/path#frag ; preserved\n'
    expect(preview(parseDocument(source), 'replacement')).toBe(source.replace('https://old.invalid/path#frag', 'replacement'))
    expect(inspectText(source)).toHaveLength(1)
  })

  it('updates just the target of an individually formatted rule', () => {
    const source = '\uFEFF[Rule]\r\n    domain ,  пример.test, DIRECT   # 🎯\r\n[Rule]\nFINAL,PROXY\n'
    const doc = parseDocument(source)
    const line = doc.lines[1]
    const formatted = formatRule({ ...line.rule!, target: 'REJECT' }, line)
    expect(changeLine(doc, 1, formatted)).toBe(source.replace('DIRECT', 'REJECT'))
    expect(formatRule(line.rule!, line)).toBe(line.raw)
    expect(changeLine(doc, 1, formatRule({ ...line.rule!, value: '$&.test' }, line))).toContain('$&.test')
  })

  it('preserves escaped commas, quotes, logical expressions and regex quantifiers', () => {
    expect(splitFields('"name,#"')).toEqual(['"name,#"'])
    expect(splitFields('a\\,b,"x,y",c')).toEqual(['a\\,b', '"x,y"', 'c'])
    const doc = parseDocument('[Rule]\nAND,((PROTOCOL,UDP),(DST-PORT,443)),REJECT\nURL-REGEX,"a{1,2}#b",DIRECT\nURL-REGEX,foo,bar,PROXY\nURL-REGEX,(unterminated,DIRECT\n')
    expect(doc.lines[1].rule?.value).toBe('((PROTOCOL,UDP),(DST-PORT,443))')
    expect(doc.lines[2].rule?.value).toBe('"a{1,2}#b"')
    expect(doc.lines[3].rule).toBeUndefined()
    expect(doc.lines[4].rule).toBeUndefined()
    expect(parseRule('FINAL,DIRECT')).toEqual({ type: 'FINAL', value: '', target: 'DIRECT', flags: [] })
  })

  it('distinguishes removing an option from setting false, preserves adjacent repeated values', () => {
    const doc = parseDocument('[General]\nipv6 = true # aa\nipv6=true\n')
    expect(changeLine(doc, 1, formatEntry('ipv6', 'false', doc.lines[1]))).toBe('[General]\nipv6 = false # aa\nipv6=true\n')
    expect(removeLine(doc, 1)).toBe('[General]\nipv6=true\n')
    expect(insertLines(parseDocument(''), 'General', ['ipv6 = false'])).toBe('[General]\nipv6 = false\n')
    expect(insertLines(parseDocument('[Rule]\r\nFINAL,PROXY'), 'General', ['ipv6 = false'])).toBe('[Rule]\r\nFINAL,PROXY\r\n[General]\r\nipv6 = false')
  })

  it('inserts a rule at the explicit last position without overriding the operator at FINAL', () => {
    const doc = parseDocument('[Rule]\nFINAL,DIRECT\n')
    expect(proposeRule(doc, { mode: 'rule', position: 1 }, rule).text)
      .toBe('[Rule]\nFINAL,DIRECT\nDOMAIN,sample.test,PROXY\n')
    expect(proposeRule(doc, { mode: 'rule', position: 0 }, rule).text)
      .toBe('[Rule]\nDOMAIN,sample.test,PROXY\nFINAL,DIRECT\n')
    expect(proposeRule(doc, { mode: 'rule', position: 2 }, rule).diagnostics.some(p => p.error)).toBe(true)
  })

  it('preserves line endings through textarea normalization, edits and movement', () => {
    const text = '[Rule]\r\nDOMAIN,sample.test,PROXY\n# comment\r\nFINAL,REJECT'
    expect(reconcile(text, normalize(text))).toBe(text)
    expect(reconcile(text, normalize(text).replace('PROXY', 'DIRECT'))).toBe(text.replace('PROXY', 'DIRECT'))
    expect(swapLines(parseDocument(text), 1, 3)).toBe('[Rule]\r\nFINAL,REJECT\n# comment\r\nDOMAIN,sample.test,PROXY')
    expect(reconcile('a\r\nb\r\n', 'a\nc\nb\n')).toBe('a\r\nc\r\nb\r\n')
    expect(reconcile('', 'a\n')).toBe('a\n')
  })
})

describe('Shadowrocket diagnostics', () => {
  it.each([
    ['[General]\nipv6 = false', false],
    ['[General]\nupdate-url = # placeholder', true],
    ['[General]\nupdate-url =', true],
    ['[General]\ripv6 = false', true],
    ['[Rule]\nRULE-SET,https://set.invalid/r,PROXY,no-resolve', false],
    ['[Proxy Group]\nRoute = url-test,PROXY,interval=10', false],
    ['[Proxy Group]\nRoute = load-balance,PROXY,DIRECT', false],
    ['[Proxy Group]\nRoute = random,PROXY,DIRECT', false],
    ['[Rule]\nIP-CIDR,2001:db8::/32,DIRECT,no-resolve', false],
    ['[Rule]\nIP-CIDR,192.0.2.0/25,PROXY', false],
    ['[Rule]\nIP-CIDR,2001:db8::/129,DIRECT', true],
    ['[Rule]\nIP-CIDR,192.0.2.256/24,PROXY', true],
    ['[Rule]\nDST-PORT,65536,PROXY', true],
    ['[Rule]\nDOMAIN,,DIRECT', true],
    ['[Rule]\nFINAL', true],
    ['[Rule]\nUNKNOWN,?something,USER', false],
    ['[General]\nupdate-url = a\n[General]\nUpdate-URL = b', true],
    ['[General]\nipv6 = enabled', true],
    ['[General]\nudp-policy-not-supported-behaviour=PROXY', true],
    ['[General]\nfuture-key = yes', false],
    ['[Proxy Group]\nA = select,B\nB = select,A', true],
    ['[Proxy Group]\nA = select,A', true],
    ['[Proxy Group]\nA = random,B\nB = select,PROXY', false],
    ['[Proxy Group]\nA = select,policy-regex-filter=^📍', false],
    ['[Proxy Group]\nA = fallback,missing', false],
    ['[General]\ndns-server = https://resolver.invalid/dns#no-h3', false],
    ['[Script]\n# Inert', false],
    ['[Unknown]\nx = \0', true],
    ['', false],
  ])('checks %s', (source, blocked) => {
    expect(inspectText(source).some(issue => issue.error)).toBe(blocked)
  })

  it('checks size in UTF-8 bytes', () => {
    const full = '# ' + 'ä'.repeat(maxBytes / 2 - 1)
    expect(inspectText(full)).toEqual([])
    expect(inspectText(full + 'a')[0].code).toBe('tooLarge')
  })

  it('distinguishes blocked rules from potential earlier matches, preserving physical lines', () => {
    const source = '[Rule]\nDOMAIN-SUFFIX,example.test,DIRECT\n' +
      'DOMAIN-WILDCARD,*.example.test,PROXY\nDOMAIN,www.example.test,PROXY\n' +
      'DOMAIN,notexample.test,DIRECT\nDOMAIN,WWW.example.test,DIRECT\nFINAL,PROXY\nGEOIP,DE,DIRECT\n'
    const issues = inspectText(source)
    expect(issues).toEqual([
      { code: 'shadowed', index: 3, previous: 1, error: false },
      { code: 'duplicate', index: 5, previous: 3, error: false },
      { code: 'afterFinal', index: 7, previous: 6, error: false },
    ])
  })

  it('keeps unresolved names, warns about credentials and preserves group option syntax', () => {
    const source = '[Proxy]\nP = test\n[Proxy Group]\nChoose = select, P, "X, Y", interval=600 ; note\n[Rule]\nFINAL,Choose\n'
    const doc = parseDocument(source)
    const line = doc.lines[3]
    expect(formatGroup(line.group!, line)).toBe(line.raw)
    expect(policies(doc).has('P')).toBe(true)
    expect(policies(doc).has('Choose')).toBe(true)
    expect(inspectText(source).map(i => i.code)).toEqual(['shared', 'unresolved'])
  })
})

describe('Shadowrocket draft operations', () => {
  const base = '[Rule]\r\nDOMAIN,first.test,DIRECT\r\nFINAL,PROXY\r\n'
  const doc = parseDocument(base)

  it('inserts before FINAL by default or at a selected line', () => {
    expect(proposeRule(doc, ruleEdit, rule).text).toBe(base.replace('FINAL', 'DOMAIN,sample.test,PROXY\r\nFINAL'))
    expect(proposeRule(doc, { ...ruleEdit, before: 1 }, rule).text).toBe(base.replace('DOMAIN', 'DOMAIN,sample.test,PROXY\r\nDOMAIN'))
    expect(proposeRule(doc, { ...ruleEdit, index: 1 }, rule).text).toBe(base.replace('DOMAIN,first.test,DIRECT', 'DOMAIN,sample.test,PROXY'))
  })

  it('rejects accidental delimiter shifts before changing the draft', () => {
    for (const target of ['invalid, extra', 'two\nlines', 'bad # cut']) {
      expect(proposeRule(doc, ruleEdit, { ...rule, target }).diagnostics[0].error).toBe(true)
    }
  })

  it('validates bulk changes including comments and sections without loading external sets', () => {
    const text = '# list\nDOMAIN-SET,https://set.invalid/r,DIRECT\n\nRULE-SET,https://rules.invalid/r,PROXY'
    const plan = proposeBulk(doc, bulk, text)
    expect(plan.diagnostics).toEqual([])
    expect(plan.text).toBe(base.replace('FINAL', text.replaceAll('\n', '\r\n') + '\r\nFINAL'))
    expect(proposeBulk(parseDocument(''), bulk, 'FINAL,DIRECT').text).toBe('[Rule]\nFINAL,DIRECT\n')
    for (const bad of ['[General]\nfoo=bar', '# nothing', 'DOMAIN,one.test,\n', 'UNKNOWN,x,DIRECT']) {
      expect(proposeBulk(doc, bulk, bad).diagnostics.some(d => d.error)).toBe(true)
    }
  })

  it('validates custom group membership and rejects cycles', () => {
    const value = { name: 'Group', type: 'select', members: ['PROXY', 'DIRECT'], options: [] }
    expect(proposeGroup(doc, groupEdit, value).text).toBe(base + '[Proxy Group]\r\nGroup = select,PROXY,DIRECT\r\n')
    expect(proposeGroup(doc, groupEdit, { ...value, members: ['Group'] }).diagnostics[0].code).toBe('cycle')
    expect(proposeGroup(doc, groupEdit, { ...value, name: 'a=b' }).diagnostics[0].error).toBe(true)
  })
})

it('validates CIDRs and remote sets without URL.canParse', () => {
  vi.stubGlobal('URL', new Proxy(URL, {
    get: (target, key) => key === 'canParse' ? undefined : Reflect.get(target, key),
  }))
  try {
    const source = '[Rule]\nIP-CIDR,2001:db8::/32,PROXY\nIP-CIDR,192.0.2.0/24,DIRECT\n' +
      'RULE-SET,https://example.invalid/r,PROXY\nDOMAIN-SET,http://example.invalid/d,DIRECT\n'
    expect(inspectText(source)).toEqual([])
    for (const value of ['2001:::1/128', '2001:db8::/129', '192.0.2.257/24', '192.0.2.0/33']) {
      expect(inspectText('[Rule]\nIP-CIDR,' + value + ',DIRECT')).toContainEqual(
        expect.objectContaining({ code: 'badCidr', error: true }),
      )
    }
    for (const row of ['RULE-SET,https://example.invalid:bad', 'DOMAIN-SET,ftp://example.invalid']) {
      expect(inspectText('[Rule]\n' + row + ',PROXY')).toContainEqual(
        expect.objectContaining({ code: 'badSet', error: false }),
      )
    }
  } finally {
    vi.unstubAllGlobals()
  }
})
