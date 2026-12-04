#!/usr/bin/env node
/** Every build produces the deployable SPA/Worker and all static locale pages without a preview dependency. */
import path from 'node:path'

import { binOf, runNode } from './lib/cli.mjs'

const vite = binOf('vite', 'vite')
runNode('scripts/patch-mediabunny.mjs')
runNode('scripts/build-open-source.mjs')
runNode(vite, { args: ['build'] })
runNode('scripts/worker-licenses.mjs')
runNode(vite, { args: ['build', '--config', 'vite.prerender.config.ts'] })
runNode('scripts/prerender.mjs')
const artifactEnvironment = { LUMAFOIL_CLIENT_DIR: path.resolve('dist/client') }
runNode('--test', { args: ['scripts/verify-built.test.mjs'], env: artifactEnvironment })
runNode('scripts/bundle-budget.mjs', { env: artifactEnvironment })
runNode('scripts/publication-scan.mjs', { args: ['--built'] })
