import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import { nextTick } from 'vue'
import History from './History.vue'
import { nodesTheme } from '@/themes/nodes/theme'
import { defaultPalette, paletteColors } from '@/themes/nodes/palette'

describe('history palette changes', () => {
  it('recolors both series without replacing their readings and restores Classic colors', async () => {
    const vuetify = createVuetify({ theme: { defaultTheme: 'nodes', themes: { nodes: nodesTheme } } })
    const chart = { name: 'LineChart', props: ['data'], template: '<div />' }
    const reading = (recv: number, sent: number) => ({ cpu: 0, mem: { current: 0, total: 1 }, net: { recv, sent, precv: 0, psent: 0 }, dio: { read: 0, write: 0 } })
    const wrapper = mount(History, { props: { type: 'h-net', tilesData: reading(100, 100) }, global: { plugins: [vuetify], stubs: { LineChart: chart } } })
    await wrapper.setProps({ tilesData: reading(200, 300) })
    await wrapper.setProps({ tilesData: reading(600, 500) })
    await wrapper.setProps({ tilesData: reading(1000, 700) })
    const expected = [[100], [200]]
    const datasets = () => wrapper.findComponent(chart).props('data').datasets as { data: number[], borderColor: string }[]
    expect(datasets().map(series => series.data)).toEqual(expected)
    const colors = paletteColors({ ...defaultPalette, background: '#f1f3f5', surface: '#ffffff' })
    vuetify.theme.themes.value.nodes = { ...vuetify.theme.themes.value.nodes, colors }
    await nextTick()
    expect(datasets().map(series => series.borderColor)).toEqual([colors.primary, colors.success])
    expect(datasets().map(series => series.data)).toEqual(expected)
    vuetify.theme.change('light')
    await nextTick()
    expect(datasets().map(series => series.borderColor)).toEqual(['rgba(255, 165, 0,0.8)', 'rgba(0, 128, 0,0.8)'])
    expect(datasets().map(series => series.data)).toEqual(expected)
    wrapper.unmount()
  })
})
