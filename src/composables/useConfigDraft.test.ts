import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick, reactive, readonly } from 'vue'
import { useConfigDraft } from './useConfigDraft'
import Data from '@/store/modules/data'
import type { Config } from '@/types/config'
import { i18n, languages } from '@/locales'

function load(tag: string) {
  Data().setNewData({ config: { log: { output: tag }, route: { final: tag } } as Config, configStamp: tag })
}

beforeEach(() => {
  setActivePinia(createPinia())
  load('start')
})
afterEach(() => vi.restoreAllMocks())

it('has local recovery instructions in every language', () => {
  for (const { value } of languages) {
    expect(i18n.global.te('savedRefresh.conflict', value)).toBe(true)
    expect(i18n.global.te('savedRefresh.discard', value)).toBe(true)
  }
})

it('isolates two forms, keeps edits on rejection, and never saves them under a newer stamp', async () => {
  const first = useConfigDraft()
  const second = useConfigDraft()
  first.appConfig.value.log.output = 'draft'
  second.appConfig.value.route.final = 'another draft'
  expect(Data().config.log.output).toBe('start')
  expect(first.appConfig.value.route.final).toBe('start')
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  expect(await first.saveConfig()).toBe(false)
  expect(save).toHaveBeenCalledWith('config', 'set', first.appConfig.value, undefined, 'start')
  expect(first.loading.value).toBe(false)
  load('changed')
  await nextTick()
  expect(first.appConfig.value.log.output).toBe('draft')
  expect(first.stale.value).toBe(true)
  expect(await first.saveConfig()).toBe(false)
  expect(save).toHaveBeenCalledTimes(1)
  first.reload()
  expect(first.appConfig.value.log.output).toBe('changed')
  expect(first.stale.value).toBe(false)
  expect(second.appConfig.value.route.final).toBe('another draft')
})

it('waits for a fresh read after a committed config save with unavailable response data', async () => {
  const draft = useConfigDraft()
  const save = vi.spyOn(Data(), 'save').mockImplementation(async () => {
    Data().invalidateData()
    return true
  })
  expect(await draft.saveConfig()).toBe(true)
  expect(draft.ready.value).toBe(false)
  expect(await draft.saveConfig()).toBe(false)
  expect(save).toHaveBeenCalledTimes(1)
  Data().refreshPending = false
  load('committed')
  await nextTick()
  expect(draft.appConfig.value.log.output).toBe('committed')
  expect(draft.ready.value).toBe(true)
})

it('isolates nested reactive rules and readonly arrays inside ordinary config fragments', () => {
  const rule = reactive({ outbound: 'original', domain: ['example.test'] })
  const domains = readonly(['readonly.test'])
  const config = {
    route: { rules: [rule, { outbound: 'other', domain: domains }] },
  }
  type Legacy = { route: {rules: {outbound: string, domain: string[]}[]} }
  const legacy = () => draft.appConfig.value as unknown as Legacy
  Data().setNewData({ config: config as unknown as Config, configStamp: 'mixed' })
  const draft = useConfigDraft()
  expect(draft.stateChange.value).toBe(true)
  const rules = legacy().route.rules
  if ('type' in rules[0] || 'type' in rules[1]) throw new Error('Expected simple rules')
  rules[0].outbound = 'edited'
  if (Array.isArray(rules[1].domain)) rules[1].domain.push('new.test')
  expect(rules[1].domain).toEqual(['readonly.test', 'new.test'])
  expect(domains).toEqual(['readonly.test'])
  expect(rule.outbound).toBe('original')
  expect(draft.stateChange.value).toBe(false)
  draft.reload()
  expect(legacy().route.rules[0].outbound).toBe('original')
  expect(draft.stateChange.value).toBe(true)
})

it('retains a late modal edit when the submitted snapshot succeeds', async () => {
  const draft = useConfigDraft()
  draft.appConfig.value.log.output = 'submitted'
  const pending = Promise.withResolvers<boolean>()
  const save = vi.spyOn(Data(), 'save').mockReturnValueOnce(pending.promise)
  const result = draft.saveConfig()
  expect(draft.loading.value).toBe(true)
  draft.appConfig.value.log.output = 'typed during request'
  expect(save.mock.calls[0][2]).toMatchObject({ log: { output: 'submitted' } })
  expect(await draft.saveConfig()).toBe(false)
  load('submitted')
  pending.resolve(true)
  expect(await result).toBe(true)
  expect(draft.appConfig.value.log.output).toBe('typed during request')
  expect(draft.stale.value).toBe(true)
  expect(await draft.saveConfig()).toBe(false)
  expect(save).toHaveBeenCalledTimes(1)
})

it('retains the old stamp when another response intervenes during a partial save', async () => {
  const draft = useConfigDraft()
  draft.appConfig.value.log.output = 'local'
  expect(await draft.commitPart(async (saved, base) => {
    expect(saved.log.output).toBe('start')
    expect(base).toBe('start')
    load('own')
    load('other')
    return true
  })).toBe(true)
  expect(draft.stale.value).toBe(true)
  expect(draft.appConfig.value.log.output).toBe('local')
  expect(await draft.saveConfig()).toBe(false)
  const send = vi.fn()
  expect(await draft.commitPart(send)).toBe(false)
  expect(send).not.toHaveBeenCalled()
})

it('preserves local fields after a refused partial save and blocks writes until refresh', async () => {
  const draft = useConfigDraft()
  draft.appConfig.value.log.output = 'private edit'
  expect(await draft.commitPart(async () => false)).toBe(false)
  expect(draft.appConfig.value.log.output).toBe('private edit')
  Data().invalidateData()
  const send = vi.fn()
  const save = vi.spyOn(Data(), 'save')
  expect(await draft.commitPart(send)).toBe(false)
  expect(await draft.saveConfig()).toBe(false)
  expect(send).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
})
