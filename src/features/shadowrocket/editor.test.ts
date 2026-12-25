import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n, languages } from '@/locales'
import ShadowrocketEditor from './ShadowrocketEditor.vue'

enableAutoUnmount(afterEach)

const dialog = defineComponent({
  props: { modelValue: Boolean },
  template: '<div v-if="modelValue" class="modal"><slot /></div>',
})
const source = '\uFEFF[General]\r\nupdate-url = https://old.invalid/config.conf\r\n' +
  '[Rule]\r\nDOMAIN,sample.test,DIRECT # annotated\r\nFINAL,PROXY\r\n'
const updateURL = 'https://panel.invalid/client.conf'
const key = (name: string) => '[data-testid="sr-' + name + '"]'

function createEditor(modelValue = source) {
  i18n.global.locale.value = 'en'
  const wrapper = mount(ShadowrocketEditor, {
    props: { modelValue, updateURL },
    global: {
      plugins: [createVuetify({ components }), i18n],
      stubs: { VDialog: dialog },
    },
  })
  const click = (id: string) => wrapper.get(key(id)).trigger('click')
  const result = () => wrapper.emitted('update:modelValue')?.at(-1)?.[0]
  return { wrapper, click, result }
}

describe('Shadowrocket settings draft', () => {
  it('only publishes edits on Apply, preserving original line endings and the original template URL', async () => {
    const { click, wrapper, result } = createEditor()
    await click('build')
    await click('rule-edit-4')
    const field = wrapper.get(key('match') + ' input')
    await field.setValue('edited.test')
    await click('submit')
    expect(result()).toBeUndefined()
    await click('tab-preview')
    expect(wrapper.get<HTMLTextAreaElement>(key('result')).element.value).toContain(updateURL)
    await click('apply')
    expect(result()).toBe(source.replace('sample.test', 'edited.test'))
  })

  it('can undo and redo moves, cancel and reopen with the unchanged source', async () => {
    const { click, wrapper, result } = createEditor()
    await click('build')
    await click('down-4')
    await click('undo')
    await click('tab-text')
    expect(wrapper.get<HTMLTextAreaElement>(key('source')).element.value).toBe(source.replaceAll('\r', ''))
    await click('redo')
    await click('cancel')
    await click('confirm')
    expect(result()).toBeUndefined()
    await click('edit')
    expect(wrapper.get('[data-testid=sr-apply]').attributes('disabled')).toBeDefined()
    await click('apply')
    expect(result()).toBeUndefined()
  })

  it('retains the open draft after an external update and blocks a stale apply', async () => {
    const { wrapper, click, result } = createEditor('')
    await click('edit')
    await wrapper.get(key('source')).setValue(source)
    await wrapper.setProps({ modelValue: '[Rule]\nFINAL,REJECT\n' })
    expect(wrapper.get<HTMLTextAreaElement>(key('source')).element.value).toContain('sample.test')
    expect(wrapper.get(key('apply')).attributes('disabled')).toBeDefined()
    await click('apply')
    expect(result()).toBeUndefined()
  })

  it('links diagnostics to the source line and refuses ambiguous managed updates', async () => {
    const { click, wrapper, result } = createEditor(source + '[General]\nupdate-url = bad\n')
    expect(wrapper.emitted('validity')?.[0]).toEqual([false])
    await click('build')
    await wrapper.get('.issue').trigger('click')
    const field = wrapper.get<HTMLTextAreaElement>(key('source'))
    expect(field.element.value.slice(field.element.selectionStart, field.element.selectionEnd)).toBe('update-url = bad')
    expect(wrapper.get(key('apply')).attributes('disabled')).toBeDefined()
    await field.setValue('[Rule]\nFINAL,DIRECT\n')
    await click('apply')
    expect(result()).toBe('[Rule]\r\nFINAL,DIRECT\r\n')
  })

  it('restores UTF-8 BOM from files and prevents an in-flight load from overwriting edits', async () => {
    const { click, wrapper, result } = createEditor('')
    await click('edit')
    const input = wrapper.get<HTMLInputElement>(key('file'))
    Object.defineProperty(input.element, 'files', { value: [new File([source], 'test.conf')] })
    await input.trigger('change')
    await flushPromises()
    expect(wrapper.get<HTMLTextAreaElement>(key('source')).element.value).toBe(source.replaceAll('\r', ''))
    let resolve!: (bytes: ArrayBuffer) => void
    vi.spyOn(input.element.files![0], 'arrayBuffer').mockReturnValueOnce(new Promise(done => resolve = done))
    await input.trigger('change')
    await wrapper.get(key('source')).setValue('[Rule]\nFINAL,DIRECT')
    resolve(new TextEncoder().encode('old').buffer)
    await flushPromises()
    expect(wrapper.text()).toContain('draft changed')
    await click('apply')
    expect(result()).toBe('[Rule]\r\nFINAL,DIRECT')
  })

  it('supports batch insertion, deletion and duplication without making remote requests', async () => {
    const { click, wrapper, result } = createEditor('[Rule]\nFINAL,DIRECT\n')
    await click('build')
    await click('add-bulk')
    await wrapper.get(key('bulk') + ' textarea').setValue('RULE-SET,https://set.invalid/r,PROXY\nDOMAIN,sample.test,REJECT')
    await click('submit')
    await click('clone-2')
    await click('remove-3')
    await click('confirm')
    await click('apply')
    expect(result()).toBe('[Rule]\nRULE-SET,https://set.invalid/r,PROXY\nDOMAIN,sample.test,REJECT\nFINAL,DIRECT\n')
  })

  it('adds DNS values without evaluating URL fragments, toggles options and edits one repeated section', async () => {
    const { click, wrapper, result } = createEditor('[General]\nipv6 = false\n[Host]\na.test = 192.0.2.3\n[Host]\nb.test = 192.0.2.4')
    await click('build')
    await click('tab-general')
    const dns = wrapper.get(key('field-dns-server') + ' input')
    await dns.setValue('https://dns.invalid/test#no-h3, 192.0.2.1')
    const boolean = wrapper.findAllComponents(components.VSelect).find(field => field.props('modelValue') === 'false')
    expect(boolean).toBeDefined()
    boolean!.vm.$emit('update:modelValue', 'true')
    await flushPromises()
    await click('tab-sections')
    const form = wrapper.get(key('section-body') + ' textarea')
    await form.setValue('a.test = 192.0.2.30')
    await click('apply')
    expect(result()).toBe('[General]\nipv6 = true\ndns-server = https://dns.invalid/test#no-h3, 192.0.2.1\n[Host]\na.test = 192.0.2.30\n[Host]\nb.test = 192.0.2.4')
  })

  it('previews a group using existing builtins and keeps a stable policy reference', async () => {
    const { click, wrapper, result } = createEditor('[Proxy Group]\nA = select,PROXY,REJECT\n[Rule]\nFINAL,A\n')
    await click('build')
    await click('tab-groups')
    await click('group-edit-2')
    const members = wrapper.findComponent(components.VCombobox)
    members.vm.$emit('update:modelValue', ['DIRECT', 'PROXY'])
    await flushPromises()
    await click('submit')
    await click('apply')
    expect(result()).toBe('[Proxy Group]\nA = select,DIRECT,PROXY\n[Rule]\nFINAL,A\n')
  })

  it('binds localized visual labels for all six panel locales', async () => {
    const { wrapper } = createEditor()
    const seen = new Set<string>()
    for (const lang of languages) {
      i18n.global.locale.value = lang.value
      await flushPromises()
      seen.add(wrapper.get(key('build')).text())
    }
    i18n.global.locale.value = 'en'
    expect(seen).toHaveLength(6)
  })
})
