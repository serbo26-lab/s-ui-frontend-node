export type Target = 'interface' | 'sub'
export interface Certificate {
  Domain: string
  Cert: string
  Key: string
  Pending: boolean
  Failure: string
  Auto: boolean
  Attempt: number
  Next: number
  Issued: number
  Expires: number
  Issuer: string
}
export function certificatePaths(c: Pick<Certificate, 'Cert' | 'Key'>, targets: Target[]) {
  const patch: Record<string, string> = {}
  if (c.Cert && c.Key) {
    for (const target of targets) {
      const prefix = target === 'interface' ? 'web' : 'sub'
      patch[prefix + 'CertFile'] = c.Cert
      patch[prefix + 'KeyFile'] = c.Key
    }
  }
  return patch
}
