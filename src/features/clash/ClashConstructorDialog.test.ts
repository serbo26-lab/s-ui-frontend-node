import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/locales'
import ClashConstructorDialog from './ClashConstructorDialog.vue'

const slot = { template: '<div><slot /></div>' }
const constructor = { props: ['settings'], emits: ['update:settings'], template: '<div />' }
const button = { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }
const global = {
  plugins: [i18n],
  stubs: { ClashConstructor: constructor, VDialog: slot, VCard: slot, VCardTitle: slot,
    VCardText: slot, VCardActions: slot, VBtn: button, VAlert: slot, VDivider: true, VSpacer: true },
}
const seed = () => ({ subClashExt: '# unchanged\nrules: []\n', subClashNoDefGrp: 'true', subClashSprtAll: 'false', subClashUdp: 'false' })

it('isolates edits until Apply and reinitializes a discarded draft on reopening', async () => {
  const settings = seed()
  const wrapper = mount(ClashConstructorDialog, { props: { modelValue: true, settings }, global })
  const editor = wrapper.findComponent(constructor)
  const draft = editor.props('settings')
  draft.subClashExt = 'rules: [MATCH,DIRECT]\n'
  draft.subClashUdp = 'true'
  expect(settings).toEqual(seed())
  await wrapper.findAll('button')[0]!.trigger('click')
  expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  expect(settings).toEqual(seed())
  await wrapper.setProps({ modelValue: false })
  await wrapper.setProps({ modelValue: true })
  expect(wrapper.findComponent(constructor).props('settings')).toEqual(seed())
  wrapper.findComponent(constructor).props('settings').subClashExt = '# applied\nrules: []\n'
  await wrapper.findAll('button')[1]!.trigger('click')
  expect(settings.subClashExt).toBe('# applied\nrules: []\n')
  expect(settings.subClashUdp).toBe('false')
  wrapper.unmount()
})

it('refuses to apply a draft over changed parent settings', async () => {
  const settings = seed()
  const wrapper = mount(ClashConstructorDialog, { props: { modelValue: true, settings }, global })
  wrapper.findComponent(constructor).props('settings').subClashExt = 'rules: [MATCH,REJECT]'
  await wrapper.setProps({ settings: { ...settings, subClashExt: '# newer\nrules: []' } })
  expect(wrapper.findAll('button')[1]!.attributes('disabled')).toBeDefined()
  await wrapper.findAll('button')[1]!.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  expect(wrapper.props('settings').subClashExt).toBe('# newer\nrules: []')
  wrapper.unmount()
})
