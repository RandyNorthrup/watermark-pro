#!/usr/bin/env node
/**
 * Writes the CycloneDX SBOM of the production dependency tree to the path
 * given as the only argument: `npm run sbom -- <file>`.
 *
 * Uses the npm that runs the script (`npm sbom`; in CI the npm bundled with
 * the `.nvmrc` Node, recorded in the SBOM's `metadata.tools`), so it adds no
 * dependency. npm describes the installed tree,
 * not the lockfile alone, so platform packages this machine did not install
 * are not listed; build and test tooling is then removed using the lockfile
 * (see `productionSbom` for why not `--omit dev`). The result is checked
 * against package.json and package-lock.json before it is written.
 */
import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { productionSbom, sbomProblems } from './lib/sbom.mjs'

const npm = process.env.npm_execpath
if (npm === undefined)
  throw new Error('Run through `npm run sbom` so the SBOM comes from the npm running it.')
const [output, ...extra] = process.argv.slice(2)
if (output === undefined || extra.length > 0)
  throw new Error('Usage: npm run sbom -- <output file>')

const NPM_OUTPUT_LIMIT_BYTES = 64 * 1024 * 1024
const NPM_TIMEOUT_MS = 120_000

const result = spawnSync(
  process.execPath,
  [npm, 'sbom', '--sbom-format', 'cyclonedx', '--sbom-type', 'application'],
  { encoding: 'utf8', maxBuffer: NPM_OUTPUT_LIMIT_BYTES, timeout: NPM_TIMEOUT_MS },
)
if (result.error !== undefined) throw result.error
if (result.status !== 0) {
  process.stderr.write(result.stderr)
  throw new Error(`npm sbom exited with ${String(result.status)}.`)
}

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'))
const manifest = await readJson('package.json')
const lockfile = await readJson('package-lock.json')
const sbom = productionSbom(JSON.parse(result.stdout), manifest, lockfile)
const problems = sbomProblems(sbom, manifest, lockfile)
if (problems.length > 0) throw new Error(`SBOM rejected:\n- ${problems.join('\n- ')}`)

await mkdir(path.dirname(path.resolve(output)), { recursive: true })
await writeFile(output, `${JSON.stringify(sbom, null, 2)}\n`)
console.info(`SBOM: ${String(sbom.components.length)} production components written to ${output}`)
