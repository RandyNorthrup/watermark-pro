/**
 * Production deployment script.
 *
 * Runs the production build (unless `--prebuilt` is passed after an isolated
 * credential-free CI build step), verifies the built production artifact layout,
 * applies pending D1 migrations to the remote database, verifies none remain,
 * and deploys the Worker with its static assets. Every step stops on failure so
 * the Worker is never deployed against an unmigrated schema.
 *
 * Authentication and Turnstile secrets are managed separately via
 * `wrangler secret put BETTER_AUTH_SECRET --env production`.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import { binOf, runNode } from './lib/cli.mjs'

const PREBUILT_FLAG = '--prebuilt'
const args = process.argv.slice(2)
if (args.some((argument) => argument !== PREBUILT_FLAG) || args.length > 1) {
  throw new Error('Usage: npm run deploy -- [--prebuilt]')
}

const ENVIRONMENT = 'production'
const DATABASE = 'watermark-pro'
const PRODUCTION_ARTIFACT = {
  redirect: '.wrangler/deploy/config.json',
  config: 'dist/watermark_pro_dev/wrangler.json',
  worker: 'dist/watermark_pro_dev/index.js',
  assets: 'dist/client',
}

const WRANGLER = binOf('wrangler', 'wrangler')

function runWrangler(wranglerArgs, extraEnv = {}) {
  console.info(`\n$ wrangler ${wranglerArgs.join(' ')}`)
  const result = spawnSync(process.execPath, [WRANGLER, ...wranglerArgs], {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  })
  if (result.status === 0) {
    return
  }
  throw new Error(`wrangler exited with ${String(result.status)}`)
}

/**
 * Verifies that every migration file in `migrations/` has been recorded in
 * the remote D1 database. `wrangler d1 migrations list` exits 0 either way and
 * lists any unapplied files by name, so we inspect its output.
 */
function assertNoPendingMigrations() {
  const result = spawnSync(
    process.execPath,
    [WRANGLER, 'd1', 'migrations', 'list', DATABASE, '--remote', '--env', ENVIRONMENT],
    { encoding: 'utf8', env: { ...process.env, CI: 'true' } },
  )
  if (result.status !== 0) {
    process.stderr.write(result.stderr)
    throw new Error(`wrangler d1 migrations list exited with ${String(result.status)}`)
  }
  const output = `${result.stdout}\n${result.stderr}`
  if (output.includes('No migrations to apply') || !/\b\d{4}_[\w-]+\.sql\b/.test(output)) {
    return
  }
  throw new Error(`Unapplied migrations remain on the remote database:\n${output}`)
}

// The Cloudflare Vite plugin resolves wrangler.jsonc for the environment named
// by CLOUDFLARE_ENV and writes the resolved config next to the build output.
// Build plugins and artifact checks need configuration, never deployment
// credentials. CI builds in a separate credential-free step; local deploys
// remove Cloudflare credential aliases from the build subprocess tree.
if (!args.includes(PREBUILT_FLAG)) {
  const withoutCloudflareCredentials = Object.fromEntries(
    Object.keys(process.env)
      .filter((name) => name.startsWith('CLOUDFLARE_') || name.startsWith('CF_'))
      .map((name) => [name, undefined]),
  )
  runNode('scripts/build.mjs', {
    env: {
      ...withoutCloudflareCredentials,
      CLOUDFLARE_ENV: ENVIRONMENT,
    },
  })
}

// A prebuilt flag cannot let a missing or development redirect migrate
// production and then deploy a different Worker. Only the verified production
// build layout is admitted before any credentialed provider operation.
try {
  const redirect = JSON.parse(readFileSync(PRODUCTION_ARTIFACT.redirect, 'utf8'))
  if (
    typeof redirect.configPath !== 'string' ||
    path.resolve(path.dirname(PRODUCTION_ARTIFACT.redirect), redirect.configPath) !==
      path.resolve(PRODUCTION_ARTIFACT.config) ||
    !Array.isArray(redirect.auxiliaryWorkers) ||
    redirect.auxiliaryWorkers.length > 0
  ) {
    throw new Error('Invalid production redirect')
  }
  const config = JSON.parse(readFileSync(PRODUCTION_ARTIFACT.config, 'utf8'))
  if (
    config.name !== DATABASE ||
    config.vars?.APP_ENV !== ENVIRONMENT ||
    config.main !== 'index.js' ||
    typeof config.assets?.directory !== 'string' ||
    path.resolve(path.dirname(PRODUCTION_ARTIFACT.config), config.assets.directory) !==
      path.resolve(PRODUCTION_ARTIFACT.assets) ||
    !statSync(PRODUCTION_ARTIFACT.worker).isFile() ||
    !statSync(PRODUCTION_ARTIFACT.assets).isDirectory()
  ) {
    throw new Error('Invalid production artifact')
  }
} catch {
  throw new Error('A verified production build is required before migration or deployment.')
}

// CI=true makes wrangler skip its confirmation prompt instead of treating a
// closed stdin as "no", which once left a migration unapplied while the
// Worker that needed it deployed anyway.
runWrangler(['d1', 'migrations', 'apply', DATABASE, '--remote', '--env', ENVIRONMENT], {
  CI: 'true',
})
assertNoPendingMigrations()
// No --env here: `wrangler deploy` follows the plugin's deploy redirect to the
// already-resolved production config in dist/.
runWrangler(['deploy'])
