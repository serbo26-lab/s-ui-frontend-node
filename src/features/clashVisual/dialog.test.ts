import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import { i18n } from '@/locales'
import Dialog from './ClashVisualDialog.vue'

const dialogStub = defineComponent({
  name: 'VDialog',
  props: { modelValue: Boolean },
  template: '<div v-if="modelValue" class="test-dialog"><slot /></div>',
})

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
  it('keeps the empty message outside the scrollable table on small screens', () => {
    const wrapper = createDialog('')
    const status = wrapper.get('.visual-table [role="status"]')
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
