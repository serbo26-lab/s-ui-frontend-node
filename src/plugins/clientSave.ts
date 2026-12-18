// The revision belongs to the displayed row or the draft. Looking it up in
// the current store at submission time would silently accept a concurrent edit.
export const clientConflict = 'client_conflict'

export function clientWrite(action: string, value: unknown) {
  const bulk = action === 'editbulk' || action === 'delbulk'
  const deleting = action === 'del' || action === 'delbulk'
  const entries = bulk ? value : [value]
  if (!Array.isArray(entries) || !entries.length) return
  const base: Record<number, string> = {}
  const payload: unknown[] = []
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') return
    const { id, editRevision, ...fields } = entry
    if (!Number.isSafeInteger(id) || id < 1 || typeof editRevision !== 'string' || !editRevision || base[id]) return
    base[id] = editRevision
    payload.push(deleting ? id : { id, ...fields })
  }
  return { clientBase: JSON.stringify(base), data: JSON.stringify(bulk ? payload : payload[0]) }
}
