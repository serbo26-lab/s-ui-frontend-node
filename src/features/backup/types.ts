export interface CompatibilityIssue {
  code: string
  table?: string
  id?: number
  field?: string
  count?: number
}

export interface CompatibilityReport {
  version: string
  omitted: CompatibilityIssue[]
  warnings: CompatibilityIssue[]
  errors: CompatibilityIssue[]
  confirmation: string
}
