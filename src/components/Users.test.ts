import { shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { describe, expect, it } from 'vitest'
import { i18n, languages } from '@/locales'
import { createClient } from '@/types/clients'
import Users from './Users.vue'

const global = {
  plugins: [createVuetify({ components }), i18n],
  renderStubDefaultSlot: true,
}

describe('exact group selection in bulk edits', () => {
  it.each(languages.map(lang => lang.value))('keeps distinct visible names in %s', locale => {
    const initial = i18n.global.locale.value
    i18n.global.locale.value = locale
    try {
      const empty = i18n.global.t('none')
      const all = i18n.global.t('all')
      const groups = ['', '-', 'Lab', 'lab', ' Lab', 'Lab ', 'A B', 'A  B', 'A\tB', 'A␠B', '"␠Lab"', empty, all]
      const clients = [...groups, 'Lab'].map((group, id) => createClient({ group, id }))
      const editor = shallowMount(Users, {
        global,
        props: { clients, data: { model: 'group', values: [] } },
      })
      const select = editor.findAllComponents(components.VSelect)[1]
      const items = select.props('items') as (string | { title: string; value: string })[]
      const options = items.map(item => typeof item === 'string' ? { title: item, value: item } : item)
      expect(options.map(item => item.value)).toEqual(groups)
      const titles = options.map(item => item.title.trim().replace(/\s+/gu, ' '))
      expect(new Set([...titles, all]).size).toBe(groups.length + 1)
      expect(titles.slice(0, 4)).toEqual([empty, '-', 'Lab', 'lab'])
      editor.unmount()
    } finally {
      i18n.global.locale.value = initial
    }
  })
})
