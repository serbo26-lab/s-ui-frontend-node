import { describe, expect, it } from 'vitest'
import { contrast, defaultPalette, loadPalette, normalizePalette, paletteColors, paletteHasLowContrast } from './palette'

describe('Nodes palette', () => {
  it('uses defaults for invalid persisted data', () => {
    expect(loadPalette({ getItem: () => '{broken' })).toEqual(defaultPalette)
    expect(normalizePalette({ accent: 'url(bad)', text: '#112233' })).toEqual({ ...defaultPalette, text: '#112233' })
  })
  it('preserves semantic state colors', () => {
    const colors = paletteColors({ ...defaultPalette, accent: '#ff0000' })
    expect(colors.error).toBe(paletteColors(defaultPalette).error)
    expect(colors.success).toBe(paletteColors(defaultPalette).success)
  })
  it('derives readable button foregrounds', () => {
    for (const accent of ['#ffffff', '#000000', '#687582']) {
      const colors = paletteColors({ ...defaultPalette, accent })
      expect(contrast(colors.primary, colors['on-primary'])).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('warns about poor text contrast', () => {
    expect(paletteHasLowContrast(defaultPalette)).toBe(false)
    expect(paletteHasLowContrast({ ...defaultPalette, text: defaultPalette.background })).toBe(true)
  })
  it('keeps status text readable on a light custom palette', () => {
    const palette = { ...defaultPalette, background: '#f1f3f5', surface: '#ffffff' }
    const colors = paletteColors(palette)
    for (const key of ['error','info','success','warning'] as const) {
      expect(contrast(colors[key], palette.background)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colors[key], palette.surface)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colors[key], colors[`on-${key}`])).toBeGreaterThanOrEqual(4.5)
    }
  })
})
