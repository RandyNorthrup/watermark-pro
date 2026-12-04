import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { productionSbom, sbomProblems } from './lib/sbom.mjs'

const manifest = {
  name: 'app',
  version: '1.0.0',
  dependencies: { lib: '2.0.0', '@scope/kit': '3.0.0' },
  devDependencies: { tool: '4.0.0' },
}
const lockfile = {
  packages: {
    '': { name: 'app', version: '1.0.0' },
    'node_modules/lib': { version: '2.0.0' },
    'node_modules/@scope/kit': { version: '3.0.0' },
    'node_modules/shared': { version: '1.1.0' },
    'node_modules/tool': { version: '4.0.0', dev: true },
    'node_modules/tool/node_modules/helper': { version: '5.0.0', dev: true },
    // A development tool that a production package names as an optional peer.
    'node_modules/runner': { version: '6.0.0', devOptional: true },
    // Also reached from a production package, as react is reached from both
    // the app and the testing libraries: it stays in the production SBOM.
    'node_modules/tool/node_modules/shared': { version: '1.1.0', dev: true },
  },
}
const component = (name, version) => ({
  'bom-ref': `${name}@${version}`,
  type: 'library',
  name,
  version,
})
/** What a full `npm sbom` (no --omit) reports for the fixture. */
const fullSbom = {
  bomFormat: 'CycloneDX',
  metadata: {
    component: { 'bom-ref': 'app@1.0.0', name: 'checkout-folder', purl: 'pkg:npm/app@1.0.0' },
  },
  components: [
    component('lib', '2.0.0'),
    component('@scope/kit', '3.0.0'),
    component('shared', '1.1.0'),
    component('tool', '4.0.0'),
    component('helper', '5.0.0'),
    component('runner', '6.0.0'),
  ],
  dependencies: [
    { ref: 'app@1.0.0', dependsOn: ['lib@2.0.0', '@scope/kit@3.0.0', 'tool@4.0.0'] },
    { ref: 'lib@2.0.0', dependsOn: ['shared@1.1.0', 'runner@6.0.0'] },
    { ref: 'tool@4.0.0', dependsOn: ['helper@5.0.0', 'shared@1.1.0'] },
  ],
}

test('the production SBOM keeps packages production reaches and drops development-only ones', () => {
  const production = productionSbom(fullSbom, manifest, lockfile)
  assert.deepEqual(
    production.components.map(({ name }) => name),
    ['lib', '@scope/kit', 'shared'],
  )
  assert.deepEqual(production.dependencies, [
    { ref: 'app@1.0.0', dependsOn: ['lib@2.0.0', '@scope/kit@3.0.0'] },
    { ref: 'lib@2.0.0', dependsOn: ['shared@1.1.0'] },
  ])
  assert.equal(production.metadata.component.name, 'app')
  assert.equal(production.metadata.component.purl, 'pkg:npm/app@1.0.0')
  assert.equal(fullSbom.metadata.component.name, 'checkout-folder')
  assert.deepEqual(sbomProblems(production, manifest, lockfile), [])
})

test('format, root, missing and stale components are each rejected', () => {
  const sbom = productionSbom(fullSbom, manifest, lockfile)
  assert.deepEqual(sbomProblems({ ...sbom, bomFormat: 'SPDX' }, manifest, lockfile), [
    'bomFormat is not CycloneDX',
  ])
  assert.deepEqual(
    sbomProblems(
      { ...sbom, metadata: { component: { purl: 'pkg:npm/other@1.0.0' } } },
      manifest,
      lockfile,
    ),
    ['metadata.component.purl is not pkg:npm/app@1.0.0'],
  )
  const [, ...withoutLib] = sbom.components
  assert.deepEqual(sbomProblems({ ...sbom, components: withoutLib }, manifest, lockfile), [
    'lib@2.0.0 is missing',
  ])
  assert.deepEqual(
    sbomProblems(
      { ...sbom, components: [component('lib', '1.9.0'), ...withoutLib] },
      manifest,
      lockfile,
    ),
    ['lib@2.0.0 is missing'],
  )
  assert.deepEqual(
    sbomProblems(sbom, { ...manifest, dependencies: { absent: '1.0.0' } }, lockfile),
    ['absent is not in the lockfile'],
  )
  assert.deepEqual(sbomProblems({}, manifest, lockfile), [
    'bomFormat is not CycloneDX',
    'metadata.component.purl is not pkg:npm/app@1.0.0',
    'lib@2.0.0 is missing',
    '@scope/kit@3.0.0 is missing',
  ])
})

function runSbom(args, env) {
  return spawnSync(process.execPath, ['scripts/sbom.mjs', ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  })
}

test('npm writes a checked CycloneDX SBOM of this project without development packages', async () => {
  assert.ok(process.env.npm_execpath, 'Run this test through npm (npm run test:ci)')
  const directory = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-sbom-'))
  try {
    const output = path.join(directory, 'nested', 'lumafoil.cdx.json')
    const result = runSbom([output])
    assert.equal(result.status, 0, result.stderr)
    const written = JSON.parse(await readFile(output, 'utf8'))
    const project = JSON.parse(await readFile('package.json', 'utf8'))
    assert.equal(written.bomFormat, 'CycloneDX')
    assert.equal(written.metadata.component.name, project.name)
    const names = new Set(written.components.map(({ name }) => name))
    // Includes react and zod, which npm's own --omit dev dropped.
    for (const name of Object.keys(project.dependencies)) assert.ok(names.has(name), name)
    // Build and test tooling that no production package depends on.
    for (const name of ['vitest', 'eslint', 'wrangler', 'typescript'])
      assert.ok(!names.has(name), `${name} must not be in the production SBOM`)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('the SBOM command refuses to guess its npm or its output path', () => {
  const withoutNpm = runSbom([path.join(os.tmpdir(), 'unused.cdx.json')], {
    npm_execpath: undefined,
  })
  assert.notEqual(withoutNpm.status, 0)
  assert.match(withoutNpm.stderr, /npm run sbom/)
  const withoutOutput = runSbom([])
  assert.notEqual(withoutOutput.status, 0)
  assert.match(withoutOutput.stderr, /Usage/)
})
