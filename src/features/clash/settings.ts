import { isMap, parseDocument } from 'yaml'

export interface ClashSettings {
  subClashExt: string
  subClashNoDefGrp: string
  subClashSprtAll: string
  subClashUdp: string
}

export function copySettings(settings: ClashSettings): ClashSettings {
  return {
    subClashExt: settings.subClashExt,
    subClashNoDefGrp: settings.subClashNoDefGrp,
    subClashSprtAll: settings.subClashSprtAll,
    subClashUdp: settings.subClashUdp,
  }
}

export function settingsStamp(settings: ClashSettings): string {
  return JSON.stringify(copySettings(settings))
}

// The raw editor accepts YAML beyond the visual model without rewriting it.
export function checkRawYaml(source: string): void {
  const doc = parseDocument(source, { merge: true, uniqueKeys: true, strict: true })
  if (doc.errors.length) throw new Error(doc.errors[0]?.message ?? 'Invalid YAML')
  if (doc.contents !== null && !isMap(doc.contents)) throw new Error('Expected one YAML mapping')
}
