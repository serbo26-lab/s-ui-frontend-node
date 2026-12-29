import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { openAsBlob } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { categoryIndex, geoProviders, geoSources, geoTags, type GeoKind, type GeoProvider } from '../../src/features/happ/geo.ts'

const run = promisify(execFile)
const output = process.argv[2]
if (!output) throw new Error('Specify the output directory')

function download(url: string, file: string, limit: number) {
  return run('curl', [
    '--fail', '--location', '--silent', '--show-error', '--proto', '=https',
    '--retry', '3', '--retry-all-errors', '--connect-timeout', '15', '--max-time', '480',
    '--max-filesize', String(limit), '--output', file, url,
  ])
}

async function generate(source: GeoProvider, kind: GeoKind) {
  const url = geoSources[source](kind)
  const dir = await mkdtemp(join(tmpdir(), 'happ-geo-'))
  try {
    const file = join(dir, kind + '.dat')
    await download(url + '.sha256sum', file + '.sha256sum', 1024)
    const expected = (await readFile(file + '.sha256sum', 'utf8')).trim().split(/\s+/)[0]
    await download(url, file, 128 * 1024 * 1024)
    const blob = await openAsBlob(file)
    const hash = createHash('sha256')
    for await (const chunk of blob.stream()) hash.update(chunk)
    if (hash.digest('hex') !== expected) throw new Error('Checksum mismatch for ' + url)
    const tags = await geoTags(blob, kind)
    const names = tags.map(tag => tag.slice(kind.length + 1)).sort()
    const index = categoryIndex(source, kind, names)
    console.log(source, kind, names.length)
    return index
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

// Publish only a complete set. Never stage a downloaded database.
const indexes = await Promise.all(geoProviders.flatMap(source =>
  [generate(source, 'geosite'), generate(source, 'geoip')]))
for (const index of indexes) {
  await writeFile(join(output, `${index.source}-${index.kind}.json`), JSON.stringify(index) + '\n')
}
