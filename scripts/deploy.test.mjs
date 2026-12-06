import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

/** Execute the shipped deployment orchestrator with recording tool fixtures. */
async function deployFixture({ args = [], extraEnv = {} } = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-deploy-test-'))
  try {
    await mkdir(path.join(directory, 'scripts/lib'), { recursive: true })
    await mkdir(path.join(directory, 'node_modules/wrangler'), {
      recursive: true,
    })
    for (const file of ['deploy.mjs', 'lib/cli.mjs']) {
      await copyFile(new URL(file, import.meta.url), path.join(directory, 'scripts', file))
    }
    await writeFile(path.join(directory, 'package.json'), JSON.stringify({ type: 'module' }))
    await writeFile(
      path.join(directory, 'node_modules/wrangler/package.json'),
      JSON.stringify({
        name: 'wrangler',
        type: 'module',
        bin: { wrangler: 'fixture.mjs' },
      }),
    )
    await mkdir(path.join(directory, 'dist/watermark_pro_dev'), {
      recursive: true,
    })
    await mkdir(path.join(directory, 'dist/client'), { recursive: true })
    await mkdir(path.join(directory, '.wrangler/deploy'), { recursive: true })
    const artifactMode = extraEnv.LUMAFOIL_DEPLOY_TEST_ARTIFACT ?? 'production'
    if (artifactMode !== 'missing') {
      await writeFile(
        path.join(directory, '.wrangler/deploy/config.json'),
        JSON.stringify({
          configPath:
            artifactMode === 'redirect'
              ? '../../dist/unexpected/wrangler.json'
              : '../../dist/watermark_pro_dev/wrangler.json',
          auxiliaryWorkers: artifactMode === 'auxiliary' ? ['unexpected'] : [],
        }),
      )
      await writeFile(
        path.join(directory, 'dist/watermark_pro_dev/wrangler.json'),
        artifactMode === 'malformed'
          ? '{'
          : JSON.stringify({
              name: artifactMode === 'development' ? 'watermark-pro-dev' : 'watermark-pro',
              vars: { APP_ENV: artifactMode === 'environment' ? 'development' : 'production' },
              main: artifactMode === 'main' ? 'unexpected.js' : 'index.js',
              assets: { directory: artifactMode === 'assets' ? '../../private' : '../client' },
            }),
      )
      if (artifactMode !== 'worker')
        await writeFile(
          path.join(directory, 'dist/watermark_pro_dev/index.js'),
          'export default {}',
        )
    }
    const recorder = String.raw`
import { appendFileSync } from 'node:fs'
const cloudflareKeys = Object.keys(process.env).filter(name => name.startsWith('CLOUDFLARE_') || name.startsWith('CF_')).sort()
appendFileSync('calls.jsonl', JSON.stringify({ kind: KIND, args: process.argv.slice(2), cloudflareKeys, environment: process.env.CLOUDFLARE_ENV, ordinary: process.env.LUMAFOIL_DEPLOY_TEST_ORDINARY === 'retained' }) + '\n')
`
    await writeFile(
      path.join(directory, 'scripts/build.mjs'),
      `const KIND = 'build'\n${recorder}\nif (process.env.LUMAFOIL_DEPLOY_TEST_BUILD_FAIL === 'true') process.exit(1)\n`,
    )
    await writeFile(
      path.join(directory, 'node_modules/wrangler/fixture.mjs'),
      `const KIND = 'wrangler'\n${recorder}`,
    )
    const result = spawnSync(process.execPath, ['scripts/deploy.mjs', ...args], {
      cwd: directory,
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        CLOUDFLARE_API_TOKEN: randomUUID(),
        CLOUDFLARE_ACCOUNT_ID: randomUUID(),
        CF_API_KEY: randomUUID(),
        CF_API_EMAIL: 'deploy-fixture@example.test',
        LUMAFOIL_DEPLOY_TEST_ORDINARY: 'retained',
        ...extraEnv,
      },
    })
    let calls = []
    try {
      const log = await readFile(path.join(directory, 'calls.jsonl'), 'utf8')
      calls = log
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    return { result, calls }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

test('local deploy removes credentials from build while retaining them only for ordered Wrangler calls', async () => {
  const { result, calls } = await deployFixture()
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(
    calls.map((call) => call.kind),
    ['build', 'wrangler', 'wrangler', 'wrangler'],
  )
  assert.deepEqual(calls[0].cloudflareKeys, ['CLOUDFLARE_ENV'])
  assert.equal(calls[0].environment, 'production')
  assert.ok(calls.every((call) => call.ordinary))
  assert.deepEqual(
    calls.slice(1).map((call) => call.args),
    [
      ['d1', 'migrations', 'apply', 'watermark-pro', '--remote', '--env', 'production'],
      ['d1', 'migrations', 'list', 'watermark-pro', '--remote', '--env', 'production'],
      ['deploy'],
    ],
  )
  for (const call of calls.slice(1)) {
    assert.deepEqual(call.cloudflareKeys, [
      'CF_API_EMAIL',
      'CF_API_KEY',
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_API_TOKEN',
    ])
  }
})

test('failed builds prevent all migration and deployment calls', async () => {
  const { result, calls } = await deployFixture({
    extraEnv: { LUMAFOIL_DEPLOY_TEST_BUILD_FAIL: 'true' },
  })
  assert.notEqual(result.status, 0)
  assert.deepEqual(
    calls.map((call) => call.kind),
    ['build'],
  )
  assert.deepEqual(calls[0].cloudflareKeys, ['CLOUDFLARE_ENV'])
})

test('CI prebuilt deployment never rebuilds and refuses unknown or repeated flags', async () => {
  const { result, calls } = await deployFixture({ args: ['--prebuilt'] })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(
    calls.map((call) => call.kind),
    ['wrangler', 'wrangler', 'wrangler'],
  )
  for (const args of [['--unknown'], ['--prebuilt', '--prebuilt']]) {
    const rejected = await deployFixture({ args })
    assert.notEqual(rejected.result.status, 0)
    assert.deepEqual(rejected.calls, [])
  }
})

test('production workflow builds before its final source guard without deployment secrets', async () => {
  const workflow = await readFile(
    new URL('../.github/workflows/deploy.yml', import.meta.url),
    'utf8',
  )
  const build = workflow.indexOf('- name: Build production artifact without deployment credentials')
  const credentialed = workflow.indexOf('- name: Migrate and deploy verified artifact')
  assert.ok(build > 0 && credentialed > build)
  const buildSection = workflow.slice(build, credentialed)
  assert.match(buildSection, /run: npm run build/)
  assert.match(buildSection, /uses: \.\/\.github\/actions\/verify-production-source/)
  assert.doesNotMatch(buildSection, /secrets\.|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID/)
  assert.match(workflow.slice(credentialed), /run: npm run deploy -- --prebuilt/)
  assert.match(workflow, /needs: \[gates, ui\]/)
})

test('missing, development, malformed or foreign prebuilt artifacts never migrate production', async () => {
  for (const artifact of [
    'missing',
    'development',
    'environment',
    'main',
    'assets',
    'malformed',
    'redirect',
    'worker',
    'auxiliary',
  ]) {
    const { result, calls } = await deployFixture({
      args: ['--prebuilt'],
      extraEnv: { LUMAFOIL_DEPLOY_TEST_ARTIFACT: artifact },
    })
    assert.notEqual(result.status, 0, artifact)
    assert.deepEqual(calls, [], artifact)
    assert.match(result.stderr, /verified production build is required/)
  }
})
