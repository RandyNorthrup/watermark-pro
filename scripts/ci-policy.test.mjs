import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmod, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

/** Exercise the actual workflow shell, so changing it changes the tested gate. */
async function stepScripts(filename, name) {
  const source = await readFile(new URL(`../.github/${filename}`, import.meta.url), 'utf8')
  const sections = source.split(`- name: ${name}\n`).slice(1)
  assert.ok(sections.length > 0, `Missing workflow step: ${name}`)
  return sections.map((section) => {
    const block = /( +)run: \|\n((?: +[^\n]*\n)+)/.exec(section)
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
