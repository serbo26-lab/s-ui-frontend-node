export const defaultPalette = {
  background: '#17191d',
  surface: '#202329',
  text: '#edf0f5',
  muted: '#aab3c2',
  accent: '#a9c5ff',
  border: '#383e48',
}
export type NodesPalette = typeof defaultPalette
export type PaletteKey = keyof NodesPalette
export const paletteKeys = Object.keys(defaultPalette) as PaletteKey[]
export const paletteStorageKey = 'sui.nodes.palette.v1'
const hexColor = /^#[0-9a-f]{6}$/i

export function normalizePalette(value: unknown): NodesPalette {
  const result = { ...defaultPalette }
  if (!value || typeof value !== 'object') return result
  const input = value as Record<string, unknown>
  for (const key of paletteKeys) {
    const color = input[key]
    if (typeof color === 'string' && hexColor.test(color)) result[key] = color.toLowerCase()
  }
  return result
}

export function loadPalette(storage?: Pick<Storage, 'getItem'>): NodesPalette {
  try {
    return normalizePalette(JSON.parse((storage ?? localStorage).getItem(paletteStorageKey) ?? '{}'))
  } catch {
    return { ...defaultPalette }
  }
}

export function persistPalette(value: NodesPalette): boolean {
  try {
    localStorage.setItem(paletteStorageKey, JSON.stringify(normalizePalette(value)))
    return true
  } catch {
    return false
  }
}

function channels(color: string): number[] {
  return [1, 3, 5].map(i => Number.parseInt(color.slice(i, i + 2), 16))
}

function luminance(color: string): number {
  const [r, g, b] = channels(color).map(v => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

export function mix(a: string, b: string, amount: number): string {
  const x = channels(a), y = channels(b)
  return '#' + x.map((v, i) => Math.round(v * (1 - amount) + y[i] * amount).toString(16).padStart(2, '0')).join('')
}

export function paletteColors(value: NodesPalette) {
  const p = normalizePalette(value)
  const onAccent = contrast(p.accent, '#000000') >= contrast(p.accent, '#ffffff') ? '#000000' : '#ffffff'
  return {
    background: p.background,
    surface: p.surface,
    'surface-bright': mix(p.surface, p.text, 0.07),
    'surface-light': mix(p.surface, p.text, 0.07),
    'surface-variant': p.border,
    'on-surface-variant': p.text,
    'on-background': p.text,
    'on-surface': p.text,
    primary: p.accent,
    'on-primary': onAccent,
    secondary: p.muted,
    'on-secondary': contrast(p.muted, '#000000') >= contrast(p.muted, '#ffffff') ? '#000000' : '#ffffff',
    'nodes-muted': p.muted,
    'nodes-border': p.border,
    error: '#f08c90', 'on-error': '#241317',
    info: '#a9c5ff', 'on-info': '#182133',
    success: '#72c6aa', 'on-success': '#10241e',
    warning: '#e0b770', 'on-warning': '#2a2010',
  }
}

export function paletteHasLowContrast(p: NodesPalette): boolean {
  return [p.background, p.surface].some(bg =>
    [p.text, p.muted, p.accent].some(fg => contrast(fg, bg) < 4.5))
}
