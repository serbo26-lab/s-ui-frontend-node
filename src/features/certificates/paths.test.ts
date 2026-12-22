import { expect, it } from 'vitest'
import { certificatePaths } from './paths'
import messages from './messages.json'

const pair = { Cert: '/cert.pem', Key: '/key.pem' }
it('only patches selected TLS paths', () => {
  expect(certificatePaths(pair, [])).toEqual({})
  expect(certificatePaths(pair, ['interface'])).toEqual({ webCertFile: pair.Cert, webKeyFile: pair.Key })
  expect(certificatePaths(pair, ['sub'])).toEqual({ subCertFile: pair.Cert, subKeyFile: pair.Key })
  expect(Object.keys(certificatePaths(pair, ['interface', 'sub']))).toHaveLength(4)
  expect(certificatePaths({ ...pair, Key: '' }, ['sub'])).toEqual({})
})
it('includes every certificate label in all panel languages', () => {
  expect(Object.keys(messages)).toHaveLength(6)
  for (const locale of Object.values(messages)) expect(Object.keys(locale)).toEqual(Object.keys(messages.en))
})
