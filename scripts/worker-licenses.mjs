#!/usr/bin/env node
/**
 * Vite writes license notices only for the main bundle. Libraries used solely
 * inside Web Workers (camera RAW and HEIC decoding) are added to the same
 * inventory here, in its format, after the client build.
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

/** Each worker-only package and the license files it ships. */
const WORKER_ONLY = [
  { name: 'flashraw', files: ['LICENSE-MIT', 'LICENSE-APACHE'] },
  { name: 'libheif-js', files: ['libheif-wasm/LICENSE'] },
]

const client = process.env.LUMAFOIL_CLIENT_DIR ?? path.join('dist', 'client')
const inventoryPath = path.join(client, 'third-party-licenses.md')
let inventory = await readFile(inventoryPath, 'utf8')
for (const { name, files } of WORKER_ONLY) {
  const root = path.join('node_modules', name)
  const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  const heading = `## ${name} - ${manifest.version} (${manifest.license})`
  if (inventory.includes(heading)) continue
  const texts = await Promise.all(files.map((file) => readFile(path.join(root, file), 'utf8')))
  inventory = `${inventory.trimEnd()}\n\n${heading}\n\n${texts.map((text) => text.trim()).join('\n\n')}\n`
}
await writeFile(inventoryPath, inventory)
console.info(`Worker-only license notices: ${WORKER_ONLY.map(({ name }) => name).join(', ')}.`)
