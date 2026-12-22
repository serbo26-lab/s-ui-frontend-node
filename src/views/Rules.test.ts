import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import type { LoadedData } from '@/store/modules/data'
import Rules from './Rules.vue'

// All the page's requests go through get and post; none may leave the test.
vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

type Cards = { requestRemoval: (row: unknown) => void, remove: (row: unknown) => Promise<void> }
type Vm = {
  rulesetCards: Cards, ruleCards: Cards, rulesets: object[],
  route: {final: string}, saveImportRule: (block: object, mode: string, applyFinal: boolean) => Promise<void>,
}

const open = async () => {
  setActivePinia(createPinia())
  vi.mocked(HttpUtils.post).mockReset()
  const config = { route: { final: 'a', rule_set: [{ type: 'local', tag: 'x' }, { type: 'local', tag: 'y' }] } }
  Data().setNewData({ time: 1, config, configStamp: 'start', rules: [{ id: 3, stamp: 's', name: '', rule: {} }] } as unknown as LoadedData)
  const page = mount(Rules, { global: { plugins: [createVuetify({ components, directives }), i18n] } })
  await flushPromises()
  return page.vm as unknown as Vm
}

describe('the rules page', () => {
  it('keeps what is edited while a rule-set is being deleted, and deletes one at a time', async () => {
    const page = await open()
    let answer: (msg: unknown) => void = () => {}
    vi.mocked(HttpUtils.post).mockImplementation(() => new Promise(resolve => { answer = resolve as never }) as never)
    const [x, y] = page.rulesets
    page.rulesetCards.requestRemoval(x)
    const deleted = page.rulesetCards.remove(x)
    page.rulesetCards.requestRemoval(y)
    void page.rulesetCards.remove(y)
    page.route.final = 'b'
    expect(HttpUtils.post).toHaveBeenCalledTimes(1)

    answer({ success: true, msg: '', obj: { time: 2, configStamp: 'saved', config: { route: { final: 'a', rule_set: [{ type: 'local', tag: 'y' }] } } } })
    await deleted
    expect(Data().config.route.final).toEqual('a')
    expect(page.route).toEqual({ final: 'b', rule_set: [{ type: 'local', tag: 'y' }] })
  })

  it('names the content of the rule it deletes', async () => {
    const page = await open()
    vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: {} } as never)
    page.ruleCards.requestRemoval(Data().rules[0])
    await page.ruleCards.remove(Data().rules[0])
    const form = vi.mocked(HttpUtils.post).mock.calls[0][1] as { data: string }
    expect(JSON.parse(form.data)).toEqual({ id: 3, stamp: 's' })
  })

  it('imports related rows in one write against the original stamp and keeps unsaved fields local', async () => {
    const page = await open()
    page.route.final = 'draft'
    vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: {
      config: { route: { final: 'b', rule_set: [] } }, configStamp: 'imported', rules: [],
    } } as never)
    await page.saveImportRule({ rules: [{ action: 'reject' }], final: 'b' }, 'replace', true)
    expect(HttpUtils.post).toHaveBeenCalledTimes(1)
    const form = vi.mocked(HttpUtils.post).mock.calls[0][1] as { data: string }
    expect(form).toMatchObject({ object: 'rules', action: 'import', configBase: 'start' })
    expect(JSON.parse(form.data)).toEqual({ mode: 'replace', rules: [{ name: '', rule: { action: 'reject' } }], final: 'b', rule_set: [] })
    expect(page.route.final).toBe('draft')
    expect(Data().config.route.final).toBe('b')
    Data().setNewData({ configStamp: 'changed-by-another-tab' })
    await page.saveImportRule({}, 'replace', false)
    expect(HttpUtils.post).toHaveBeenCalledTimes(1)
  })
})
