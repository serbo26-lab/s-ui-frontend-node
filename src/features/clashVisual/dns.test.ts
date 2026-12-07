import { describe, it, expect } from 'vitest'
import { dnsDefault, parseMiniDns, saveDns, dnsIssues } from './dnsModel'
import { readConfig } from './model'
import { checkConfig } from './checks'
import { stringify } from 'yaml'
describe('DNS tab', () => {
  it('starts with S-UI defaults and reads the single DNS mapping', () => {
    expect(parseMiniDns(stringify({ dns: dnsDefault }))).toEqual(dnsDefault)
    expect(dnsIssues(dnsDefault, {})).toEqual([])
    expect(() => parseMiniDns('dns: {}\nrules: []')).toThrow()
    expect(() => parseMiniDns('dns: [')).toThrow()
  })
  it('keeps existing root order, other keys and unchanged comments', () => {
    const text = 'mode: rule\n# existing\nrules: [MATCH,DIRECT]\n'
    const added = saveDns(text, dnsDefault)
    expect(Object.keys(readConfig(added))).toEqual(['mode', 'rules', 'dns'])
    expect(readConfig(added).rules).toEqual(readConfig(text).rules)
    expect(added).toContain('# existing')
    const first =
      'dns:\n  enable: true\n  nameserver:\n    - 1.1.1.1 # retained\nmode: rule\nrules: ["MATCH,DIRECT"]\n'
    const next = saveDns(first, { enable: true, nameserver: ['1.1.1.1', '8.8.8.8'] })
    expect(Object.keys(readConfig(next))).toEqual(['dns', 'mode', 'rules'])
    expect(next).toContain('# retained')
    expect(saveDns(first, readConfig(first).dns as typeof dnsDefault)).toBe(first)
  })
  it('detects documented dependencies and address families', () => {
    const issues = dnsIssues(
      {
        ...dnsDefault,
        'respect-rules': true,
        'prefer-h3': true,
        'default-nameserver': ['https://dns.google/dns-query'],
        'fake-ip-range6': '10.0.0.0/8',
      },
      {},
    )
    expect(issues.map((x) => x.detail)).toEqual(
      expect.arrayContaining([
        'proxy-server-nameserver',
        'respect-rules + prefer-h3',
        'default-nameserver',
        'fake-ip-range6',
      ]),
    )
    expect(
      dnsIssues(
        {
          ...dnsDefault,
          'default-nameserver': ['tls://1.1.1.1', 'https://[2606:4700:4700::1111]/dns-query'],
        },
        {},
      ),
    ).toEqual([])
    expect(dnsIssues({ ...dnsDefault, nameserver: [] }, {}).some((x) => x.level === 'error')).toBe(
      true,
    )
    expect(
      dnsIssues(
        {
          ...dnsDefault,
          'fake-ip-filter-mode': 'rule',
          'fake-ip-filter': ['DOMAIN,example.org,real-ip', 'MATCH,fake-ip'],
        },
        {},
      ),
    ).toEqual([])
  })
  it('integrates DNS findings without changing rule logic', () => {
    expect(
      checkConfig(
        { dns: { enable: true, nameserver: [] }, rules: ['MATCH,DIRECT'] },
        true,
        false,
      ).map((f) => f.path),
    ).toContainEqual(['dns'])
  })
})
