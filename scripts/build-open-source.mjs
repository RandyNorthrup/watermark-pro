/** Package the corresponding source for the MPL library actually shipped in the video tools. */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { zipSync } from 'fflate'

import { patchMediabunny } from './lib/mediabunny-patch.mjs'

await patchMediabunny(process.cwd())

const PACKAGE = 'mediabunny'
const root = path.join('node_modules', PACKAGE)
const project = JSON.parse(await readFile('package.json', 'utf8'))
const installed = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
if (
  installed.version !== project.dependencies[PACKAGE] ||
  !/^\d+\.\d+\.\d+$/.test(installed.version)
)
  throw new Error('The distributed media source must match the exact installed dependency pin.')
const filename = `${PACKAGE}-${installed.version}-source.zip`
const offer = await readFile('public/open-source.md', 'utf8')
if (!offer.includes(filename))
  throw new Error('Update the source offer when changing the media dependency version.')

const entries = {}
for (const filename of ['LICENSE', 'README.md', 'package.json']) {
  entries[filename] = await readFile(path.join(root, filename))
}
entries['LUMAFOIL-PATCH.mjs'] = await readFile('scripts/lib/mediabunny-patch.mjs')
const seedPath = 'docs/licenses/mediabunny-1.55.6-sdk-patch.json'
const seedBytes = await readFile(seedPath)
const seed = JSON.parse(seedBytes.toString('utf8'))
entries[seedPath] = seedBytes
for (const [name, source] of Object.entries(seed.sharedPreferredSource)) {
  entries[name] = Buffer.from(source.source)
}
// The parser preferred source is added by the guard; transitive originals come
// from the verified offline upstream seed instead of the incomplete npm src tree.
entries['shared/aac-misc.ts'] = await readFile(path.join(root, 'shared/aac-misc.ts'))
// The seed carries exact compiled/declaration/map bytes and their installed paths.
// Keep the preferred-source archive free of generated dist directories, as the
// publication policy requires; every matching artifact remains reconstructable.
const source = path.join(root, 'src')
const sourceEntries = await readdir(source, { recursive: true, withFileTypes: true })
for (const entry of sourceEntries) {
  if (entry.isSymbolicLink()) throw new Error('Source archives may not follow symbolic links.')
  if (!entry.isFile()) continue
  const absolute = path.join(entry.parentPath, entry.name)
  const relative = path.relative(root, absolute).replaceAll('\\', '/')
  entries[relative] = await readFile(absolute)
}
const output = path.join('public', 'open-source')
await mkdir(output, { recursive: true })
// ZIP uses local calendar fields; a fixed calendar date makes this archive reproducible.
await writeFile(
  path.join(output, filename),
  zipSync(entries, { level: 9, mtime: new Date(2000, 0, 1) }),
)
console.info(
  `Packaged ${PACKAGE} ${installed.version}: ${Object.keys(entries).length} source/license files.`,
)

// libheif (LGPL-3.0) ships unmodified as its own WASM file; the notice must
// name the exact installed version and carry its license text.
const HEIF = 'libheif-js'
const heifInstalled = JSON.parse(
  await readFile(path.join('node_modules', HEIF, 'package.json'), 'utf8'),
)
if (heifInstalled.version !== project.dependencies[HEIF])
  throw new Error('The HEIC decoder notice must match the exact installed dependency pin.')
const heifLicense = `${HEIF}-${heifInstalled.version}-LICENSE.txt`
if (!offer.includes(heifLicense) || !offer.includes(`libheif-js **${heifInstalled.version}**`))
  throw new Error('Update the HEIC decoder notice when changing the libheif-js version.')
const shippedLicense = await readFile(path.join('public', 'open-source', heifLicense))
const packageLicense = await readFile(path.join('node_modules', HEIF, 'libheif-wasm', 'LICENSE'))
if (!shippedLicense.equals(packageLicense))
  throw new Error('The shipped HEIC decoder license must be the one in the installed package.')
console.info(`Verified the ${HEIF} ${heifInstalled.version} notice and license.`)
