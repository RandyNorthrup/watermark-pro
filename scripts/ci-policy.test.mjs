import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

/** Exercise the actual workflow shell, so changing it changes the tested gate. */
async function stepScripts(filename, name) {
  const source = await readFile(new URL(`../.github/${filename}`, import.meta.url), 'utf8')
  const sections = source.split(`- name: ${name}\n`).slice(1)
  assert.ok(sections.length > 0, `Missing workflow step: ${name}`)
  return sections.map((section) => {
    // The script is every line indented past `run:`; the next step is not.
    const block = /( +)run: \|\n((?:\1 {2}[^\n]*\n)+)/.exec(section)
    assert.ok(block, `Missing shell for ${name}`)
    const indentation = block[1].length + 2
    return block[2]
      .split('\n')
      .map((line) => line.slice(indentation))
      .join('\n')
  })
}

function shell(script, env) {
  return spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  })
}

test('the required aggregate rejects each failed, skipped, cancelled or absent prerequisite/device', async () => {
  const [script] = await stepScripts(
    'workflows/ci.yml',
    'Require every device and prerequisite to succeed',
  )
  const green = Object.fromEntries(
    [
      'QUALITY_RESULT',
      'SAST_RESULT',
      'MATRIX_RESULT',
      'DESKTOP_RESULT',
      'IPHONE_1_RESULT',
      'IPHONE_2_RESULT',
      'IPAD_1_RESULT',
      'IPAD_2_RESULT',
      'ANDROID_RESULT',
    ].map((key) => [key, 'success']),
  )
  assert.equal(shell(script, green).status, 0)
  for (const key of Object.keys(green)) {
    for (const result of ['failure', 'skipped', 'cancelled', '', 'neutral']) {
      const output = shell(script, { ...green, [key]: result })
      assert.equal(output.status, 1, `${key}=${result} must block merges`)
      assert.match(output.stdout, new RegExp(key))
    }
  }
})

test('deploy needs passing UI audits or a current, dated owner exception', async () => {
  const [script] = await stepScripts(
    'workflows/deploy.yml',
    'Require passing UI audits or a current owner exception',
  )
  const today = new Date().toISOString().slice(0, 10)
  const run = (UI_RESULT, EXCEPTION_UNTIL, AUDITS_RAN = 'true') =>
    shell(script, { UI_RESULT, EXCEPTION_UNTIL, AUDITS_RAN })
  assert.equal(run('success', '').status, 0)
  // A failure before any audit ran is not a measured failure.
  for (const ran of ['false', ''])
    assert.equal(run('failure', '9999-12-31', ran).status, 1, `audits ran=${ran || 'absent'}`)
  assert.equal(run('failure', '').status, 1)
  assert.equal(run('failure', 'soon').status, 1)
  assert.equal(run('failure', '2000-01-01').status, 1)
  assert.equal(run('failure', today).status, 0)
  assert.equal(run('failure', '9999-12-31').status, 0)
  for (const result of ['skipped', 'cancelled', ''])
    assert.equal(run(result, '9999-12-31').status, 1, `${result || 'absent'} audits must block`)
})

test('the audit workflow reports that audits ran only when the matrix ran them', async () => {
  const [script] = await stepScripts('workflows/audit-ui.yml', 'Record whether the audits ran')
  const directory = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-audits-ran-'))
  try {
    const output = path.join(directory, 'output')
    const ran = async (MATRIX_RESULT, AUDIT_RESULT) => {
      await writeFile(output, '')
      assert.equal(shell(script, { MATRIX_RESULT, AUDIT_RESULT, GITHUB_OUTPUT: output }).status, 0)
      const written = await readFile(output, 'utf8')
      return written.trim()
    }
    assert.equal(await ran('success', 'success'), 'audits_ran=true')
    assert.equal(await ran('success', 'failure'), 'audits_ran=true')
    for (const [matrix, audit] of [
      ['failure', 'skipped'],
      ['success', 'skipped'],
      ['success', 'cancelled'],
      ['cancelled', 'skipped'],
      ['success', ''],
    ])
      assert.equal(await ran(matrix, audit), 'audits_ran=false', `${matrix}/${audit || 'absent'}`)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('a dispatch may narrow the audit matrix to one kind; a workflow call never does', async () => {
  const source = await readFile(
    new URL('../.github/workflows/audit-ui.yml', import.meta.url),
    'utf8',
  )
  const call = /\n {2}workflow_call:\n((?: {4}[^\n]*\n)+)/.exec(source)
  assert.ok(call, 'Missing workflow_call trigger')
  assert.doesNotMatch(call[1], /^ {4}inputs:/m, 'Deploy must not be able to narrow the audits')
  assert.match(source, /AUDIT_KINDS: \$\{\{ inputs\.kinds \|\| 'all' \}\}/)
  const [script] = await stepScripts(
    'workflows/audit-ui.yml',
    'Derive the complete audit matrix from the shared page inventory',
  )
  const { AUDIT_SURFACES } = await import('./lib/audit-surfaces.mjs')
  const directory = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-audit-matrix-'))
  try {
    const output = path.join(directory, 'output')
    const kinds = async (AUDIT_KINDS) => {
      await writeFile(output, '')
      const result = shell(script, { AUDIT_KINDS, GITHUB_OUTPUT: output })
      if (result.status !== 0) return null
      const written = await readFile(output, 'utf8')
      const { include } = JSON.parse(written.trim().replace(/^entries=/, ''))
      return include
    }
    const screenshots = ['desktop', 'phone', 'tablet', 'android'].map((p) => `screenshots:${p}`)
    const expectedSurfaces = AUDIT_SURFACES.map((surface) => surface.id).toSorted((a, b) =>
      a.localeCompare(b),
    )
    const verifyLighthouseCoverage = (entries) => {
      const lighthouseEntries = entries.filter((entry) => entry.kind === 'lighthouse')
      for (const factor of ['desktop', 'mobile']) {
        const covered = lighthouseEntries
          .filter((entry) => entry.factor === factor)
          .flatMap((entry) => entry.surface.split(','))
        assert.equal(covered.length, expectedSurfaces.length, `${factor} must not duplicate pages`)
        assert.deepEqual(
          covered.toSorted((a, b) => a.localeCompare(b)),
          expectedSurfaces,
          `${factor} must cover every declared audit surface`,
        )
      }
      return lighthouseEntries.map((entry) => `lighthouse:${entry.label}`)
    }
    const allEntries = await kinds('all')
    assert.ok(allEntries !== null)
    const lighthouseLabels = verifyLighthouseCoverage(allEntries)
    assert.deepEqual(
      allEntries.map((entry) => `${entry.kind}:${entry.label}`),
      [...lighthouseLabels, ...screenshots],
    )
    const screenshotEntries = await kinds('screenshots')
    assert.ok(screenshotEntries !== null)
    assert.deepEqual(
      screenshotEntries.map((entry) => `${entry.kind}:${entry.label}`),
      screenshots,
    )
    const lighthouseEntries = await kinds('lighthouse')
    assert.ok(lighthouseEntries !== null)
    assert.deepEqual(verifyLighthouseCoverage(lighthouseEntries), lighthouseLabels)
    assert.equal(
      lighthouseEntries.every((entry) => entry.kind === 'lighthouse'),
      true,
    )
    for (const value of ['', 'none', 'screenshots,lighthouse'])
      assert.equal(await kinds(value), null, `kinds=${value || 'absent'} must be refused`)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('both production guards reject non-main refs, stale commits and failed API reads', async () => {
  const workflow = await readFile(
    new URL('../.github/workflows/deploy.yml', import.meta.url),
    'utf8',
  )
  assert.equal(workflow.split('uses: ./.github/actions/verify-production-source').length - 1, 2)
  const scripts = await stepScripts(
    'actions/verify-production-source/action.yml',
    'Require the current main commit',
  )
  assert.equal(scripts.length, 1)
  const directory = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-ci-policy-'))
  try {
    const executable = path.join(directory, 'gh')
    await writeFile(
      executable,
      '#!/bin/sh\nif [ "$FAKE_GH_FAIL" = true ]; then exit 1; fi\nprintf "%s\\n" "$FAKE_GH_SHA"\n',
    )
    await chmod(executable, 0o755)
    const green = {
      PATH: `${directory}:${process.env.PATH}`,
      SOURCE_REF: 'refs/heads/main',
      SOURCE_SHA: 'verified',
      SOURCE_REPOSITORY: 'fixture/repository',
      FAKE_GH_SHA: 'verified',
      FAKE_GH_FAIL: 'false',
    }
    for (const script of scripts) {
      assert.equal(shell(script, green).status, 0)
      for (const SOURCE_REF of ['refs/heads/feature', 'refs/tags/main', 'refs/pull/1/merge'])
        assert.equal(shell(script, { ...green, SOURCE_REF }).status, 1)
      assert.equal(shell(script, { ...green, FAKE_GH_SHA: 'newer' }).status, 1)
      assert.equal(shell(script, { ...green, FAKE_GH_FAIL: 'true' }).status, 1)
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

/** Every remote action a workflow or composite action runs, as `owner/repo@ref`. */
async function remoteActionPins() {
  const github = new URL('../.github/', import.meta.url)
  const workflowNames = await readdir(new URL('workflows/', github))
  const actionNames = await readdir(new URL('actions/', github))
  const workflows = workflowNames
    .filter((name) => name.endsWith('.yml'))
    .map((name) => `workflows/${name}`)
  const actions = actionNames.map((name) => `actions/${name}/action.yml`)
  const pins = new Map()
  for (const file of [...workflows, ...actions]) {
    const source = await readFile(new URL(file, github), 'utf8')
    for (const [, reference] of source.matchAll(/^\s*(?:-\s+)?uses:\s*([^\s#]+)/gm)) {
      if (!reference.startsWith('./')) pins.set(reference, file)
    }
  }
  return pins
}

test('every remote action is pinned to a full SHA that the Actions allowlist permits', async () => {
  const policy = JSON.parse(
    await readFile(new URL('../.github/repository-policy.json', import.meta.url), 'utf8'),
  )
  const selected = policy.endpoints.find(({ path: endpoint }) =>
    endpoint.endsWith('/actions/permissions/selected-actions'),
  )
  assert.ok(selected, 'The policy must state the selected-actions allowlist')
  const allowed = new Set(selected.expected.patterns_allowed)
  const pins = await remoteActionPins()
  assert.ok(pins.size > 0, 'No remote actions found; the scan is broken')
  for (const [reference, file] of pins) {
    assert.match(
      reference,
      /^[\w.-]+\/[\w.-]+(?:\/[\w.-]+)*@[0-9a-f]{40}$/,
      `${file}: ${reference} is not SHA-pinned`,
    )
    // A pin outside the allowlist does not fail a pull request: GitHub refuses
    // to start the workflow (Deploy showed "startup_failure" after #31).
    assert.ok(allowed.has(reference), `${file}: ${reference} is not on the Actions allowlist`)
  }
  for (const pattern of allowed)
    assert.ok(pins.has(pattern), `Allowlist entry ${pattern} is no longer used; remove it`)
})

const digest = (content) => createHash('sha256').update(content).digest('hex')
const lines = (text) => text.trim().split('\n')

test('Deploy attests every Worker bundle file, an asset manifest and the SBOM, and refuses env files', async () => {
  const [script] = await stepScripts('workflows/deploy.yml', 'Collect the deployed release files')
  const directory = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-release-'))
  const project = path.join(directory, 'project')
  const write = async (file, content) => {
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, content)
  }
  try {
    await write(
      path.join(project, '.wrangler/deploy/config.json'),
      JSON.stringify({ configPath: '../../dist/worker_env/wrangler.json' }),
    )
    const worker = {
      'wrangler.json': '{}',
      'index.js': 'export default {}',
      '.vite/manifest.json': '{"hidden":true}',
    }
    for (const [name, content] of Object.entries(worker))
      await write(path.join(project, 'dist/worker_env', name), content)
    await write(path.join(project, 'dist/client/index.html'), '<!doctype html>')
    await write(path.join(project, 'dist/client/assets/app.js'), 'app()')
    const sbom = '{"bomFormat":"CycloneDX"}'
    await write(path.join(directory, 'sbom/lumafoil.cdx.json'), sbom)
    const env = {
      RELEASE_DIR: path.join(directory, 'release'),
      SUBJECTS_DIR: path.join(directory, 'subjects'),
      SBOM_FILE: path.join(directory, 'sbom/lumafoil.cdx.json'),
    }
    const run = () =>
      spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: project,
        encoding: 'utf8',
        env: { ...process.env, ...env },
      })

    const result = run()
    assert.equal(result.status, 0, result.stderr)
    const assets = await readFile(path.join(env.RELEASE_DIR, 'client-assets.sha256'), 'utf8')
    assert.deepEqual(lines(assets), [
      `${digest('app()')}  assets/app.js`,
      `${digest('<!doctype html>')}  index.html`,
    ])
    const bundle = [
      `${digest(assets)}  client-assets.sha256`,
      `${digest(worker['.vite/manifest.json'])}  worker/.vite/manifest.json`,
      `${digest(worker['index.js'])}  worker/index.js`,
      `${digest(worker['wrangler.json'])}  worker/wrangler.json`,
    ]
    const subjects = (name) => readFile(path.join(env.SUBJECTS_DIR, name), 'utf8')
    assert.deepEqual(lines(await subjects('bundle.sha256')), bundle)
    assert.deepEqual(lines(await subjects('provenance.sha256')), [
      ...bundle,
      `${digest(sbom)}  lumafoil.cdx.json`,
    ])
    assert.equal(await readFile(path.join(env.RELEASE_DIR, 'lumafoil.cdx.json'), 'utf8'), sbom)

    await rm(env.RELEASE_DIR, { recursive: true })
    await write(path.join(project, 'dist/worker_env/.dev.vars'), 'SECRET=value')
    const withEnvironmentFile = run()
    assert.equal(withEnvironmentFile.status, 1)
    assert.match(withEnvironmentFile.stdout, /environment file/)
    await rm(path.join(project, 'dist/worker_env/.dev.vars'))

    await rm(env.RELEASE_DIR, { recursive: true })
    await rm(env.SBOM_FILE)
    assert.notEqual(run().status, 0, 'a missing SBOM must stop the release')

    await rm(env.RELEASE_DIR, { recursive: true })
    await rm(path.join(project, '.wrangler'), { recursive: true })
    assert.notEqual(run().status, 0, 'an unknown Worker bundle must stop the release')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
