import type { Msg } from './httputil'

export const settingsConflict = 'settings_conflict'
export const resourceConflict = 'resource_conflict'
export const deleteIfCurrent = 'deleteIfCurrent'

// The transaction committed. Only the read that normally supplies the response failed.
export const savedRefreshRequired = 'saved_refresh_required'
export type SaveResult<T> = T | { reloadRequired: true }

export function savedData<T extends object>({ msg, obj }: Msg<SaveResult<T>>): T | undefined {
  if (msg === savedRefreshRequired || !obj || typeof obj !== 'object' || 'reloadRequired' in obj) return
  return obj
}
