import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import { i18n } from '@/locales'
import Dialog from './ClashVisualDialog.vue'
import SourceDialog from './RuleSourceDialog.vue'
import { readConfig } from './model'

const dialogStub = defineComponent({
  name: 'VDialog',
  props: { modelValue: Boolean },
  template: '<div v-if="modelValue" class="test-dialog"><slot /></div>',
})

const fieldStub = {
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  template: `<input :value="modelValue" @input="$emit('update:modelValue', $event.target.value)" />`,
}

function createDialog(source = 'rules: ["DOMAIN,example.invalid,DIRECT", "MATCH,DIRECT"]\n') {
  i18n.global.locale.value = 'en'
  return shallowMount(Dialog, {
    props: {
      modelValue: true,
      source,
      noDefault: true,
      supportAll: false,
    },
    global: {
      plugins: [createVuetify(), i18n],
      renderStubDefaultSlot: true,
      stubs: {
        VDialog: dialogStub, Editor: true,
        VTable: { template: '<div><table><slot /></table><slot name="bottom" /></div>' },
      },
    },
  })
}

describe('Clash draft lifecycle', () => {
  it.each(['file', 'http'])('keeps the fallback payload visible when switching to %s', async (type) => {
    i18n.global.locale.value = 'en'
    const wrapper = shallowMount(SourceDialog, {
      props: { source: '', config: {}, action: { kind: 'rule-providers', original: '' }, stale: false },
      global: {
        plugins: [createVuetify(), i18n],
        renderStubDefaultSlot: true,
        stubs: { VDialog: dialogStub, VTextField: fieldStub, VTextarea: fieldStub, VSelect: fieldStub },
      },
    })
    const field = (id: string) => wrapper.get('[data-testid="clash-' + id + '"]')
    await field('source-name').setValue('Local')
    await field('payload').setValue('+.example.test')
    await wrapper.get('[label="type"]').setValue(type)
    expect(wrapper.get<HTMLInputElement>('[data-testid="clash-payload"]').element.value).toBe('+.example.test')
    await wrapper.get(type === 'http' ? '[label="url"]' : '[label="path"]')
      .setValue(type === 'http' ? 'https://example.test/list' : './local.yaml')
    await field('payload').setValue('')
    await wrapper.get('[data-testid="clash-source-save"]').trigger('click')
    const source = wrapper.emitted<[string, string]>('saved')![0]![0]
    expect(readConfig(source)).not.toHaveProperty('rule-providers.Local.payload')
    wrapper.unmount()
  })
  it('announces empty results using a native output outside the scrollable table', () => {
    const wrapper = createDialog('')
    const status = wrapper.get('.visual-table output')
    expect(status.text()).toContain('No entries')
    expect(status.element.closest('table')).toBeNull()
    wrapper.unmount()
  })

  it('refuses to apply a draft after external subscription settings change', async () => {
    const wrapper = createDialog()
    await wrapper.get('[aria-label="Down 1"]').trigger('click')
    await wrapper.setProps({ supportAll: true })
    await wrapper.get('.visual-footer [variant="tonal"]').trigger('click')
    expect(wrapper.emitted('update:source')).toBeUndefined()
    wrapper.unmount()
  })
  it('resets nested confirmations when the parent closes and opens again', async () => {
    const wrapper = createDialog()
    await wrapper.get('[aria-label="Delete 1"]').trigger('click')
    expect(wrapper.findAll('.test-dialog')).toHaveLength(2)
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    expect(wrapper.findAll('.test-dialog')).toHaveLength(1)
    expect(wrapper.emitted('update:source')).toBeUndefined()
    wrapper.unmount()
  })

  it('stages edits until Apply and asks before discarding them', async () => {
    const wrapper = createDialog()
    await wrapper.get('[aria-label="Down 1"]').trigger('click')
    expect(wrapper.emitted('update:source')).toBeUndefined()
    await wrapper.get('[aria-label="Close"]').trigger('click')
    expect(wrapper.text()).toContain('Discard')
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    expect(wrapper.findAll('.test-dialog')).toHaveLength(1)
    await wrapper.get('[aria-label="Down 1"]').trigger('click')
    await wrapper.get('.visual-footer [variant="tonal"]').trigger('click')
    expect(wrapper.emitted('update:source')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
