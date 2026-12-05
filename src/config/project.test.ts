import { describe, expect, it } from 'vitest'
import { isProjectRelease } from './project'

describe('fork release source', () => {
  it('accepts release links only from the fork', () => {
    expect(isProjectRelease('https://github.com/serbo26-lab/s-ui-node/releases/tag/v1.7.0')).toBe(true)
    for (const url of [
      'https://github.com/alireza0/s-ui/releases/tag/v1.7.0',
      'https://github.com/serbo26-lab/s-ui-node-other/releases/tag/v1.7.0',
      'https://example.test/serbo26-lab/s-ui-node/releases/tag/v1.7.0',
      'https://user:password@github.com/serbo26-lab/s-ui-node/releases/tag/v1.7.0',
      'https://github.com/serbo26-lab/s-ui-node/releases/tag/',
      'javascript:alert(1)', '',
    ]) expect(isProjectRelease(url)).toBe(false)
  })
})
