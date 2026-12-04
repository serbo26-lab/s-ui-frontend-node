export const projectName = 'S-UI Nodes'
export const projectRepository = 'serbo26-lab/s-ui-node'
export const projectURL = 'https://github.com/' + projectRepository
export const projectReleasesURL = projectURL + '/releases'

export function isProjectRelease(value: string): boolean {
  try {
    const url = new URL(value)
    const prefix = '/' + projectRepository + '/releases/tag/'
    return url.origin === 'https://github.com' && !url.username && !url.password
      && url.pathname.startsWith(prefix) && url.pathname.length > prefix.length
  } catch {
    return false
  }
}
