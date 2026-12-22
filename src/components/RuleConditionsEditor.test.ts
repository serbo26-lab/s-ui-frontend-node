import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n } from '@/locales'
import RuleConditionsEditor from './RuleConditionsEditor.vue'

it('edits the display name and addresses logical rows by their zero-based index', async () => {
  const wrapper = mount(RuleConditionsEditor, {
    props: { name: 'first', logical: false, count: 2 },
    slots: { default: ({ index }: { index: number }) => 'row-' + index },
    global: { plugins: [createVuetify({ components }), i18n] },
  })
  expect(wrapper.text()).toContain('row-0')
  expect(wrapper.text()).not.toContain('row-1')
  await wrapper.get('input[type="text"]').setValue('label')
  expect(wrapper.emitted('update:name')?.at(-1)).toEqual(['label'])
  await wrapper.setProps({ logical: true })
  expect(wrapper.text()).toContain('row-1')
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('add')).toHaveLength(1)
  await wrapper.findAll('[aria-label="' + i18n.global.t('actions.del') + '"]')[1].trigger('click')
  expect(wrapper.emitted('remove')).toEqual([[1]])
  await wrapper.setProps({ count: 1 })
  expect(wrapper.find('[aria-label="' + i18n.global.t('actions.del') + '"]').exists()).toBe(false)
  wrapper.unmount()
})
