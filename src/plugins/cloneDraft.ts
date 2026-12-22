import { toRaw } from 'vue'

// Form data is a JSON tree. Imported fragments may contain Vue proxies even
// below a plain object. Unwrap each branch and keep optional fields intact.
export function cloneDraft<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  const raw = toRaw(value)
  if (Array.isArray(raw)) return raw.map(cloneDraft) as T
  return Object.fromEntries(Object.entries(raw).map(([key, child]) => [key, cloneDraft(child)])) as T
}
