/** Narrows npm's CycloneDX output to the production tree and checks it against the lockfile. */

const LOCK_PREFIX = 'node_modules/'

function lockName(lockPath) {
  return lockPath.slice(lockPath.lastIndexOf(LOCK_PREFIX) + LOCK_PREFIX.length)
}

/**
 * Every `name@version` the lockfile installs only for development. npm marks
 * those `dev`, or `devOptional` when production reaches them only through an
 * optional peer (better-auth and drizzle-orm name vitest, typescript, vite and
 * test runners that way; none is in the build). A release that is also a
 * plain production dependency somewhere has an entry with neither flag and
 * is therefore not listed.
 */
function developmentOnly(lockfile) {
  const entries = Object.entries(lockfile.packages ?? {}).filter(([lockPath]) =>
    lockPath.includes(LOCK_PREFIX),
  )
  const production = new Set(
    entries
      .filter(([, entry]) => entry.dev !== true && entry.devOptional !== true)
      .map(([lockPath, entry]) => `${lockName(lockPath)}@${entry.version}`),
  )
  return new Set(
    entries
      .map(([lockPath, entry]) => `${lockName(lockPath)}@${entry.version}`)
      .filter((key) => !production.has(key)),
  )
}

/**
 * The production part of a full `npm sbom`. npm's own `--omit dev` is not
 * used: it drops every package below a devDependency, so on 2026-12-04 it
 * left out react, react-dom, zod and @tanstack/react-router, which the
 * testing and tooling packages also reach. The lockfile's `dev` flags are
 * npm's installer view of the same question and keep those. npm also names
 * the root component after the checkout directory (its `purl` and `bom-ref`
 * already carry the package name), so the root takes the package name.
 */
export function productionSbom(sbom, manifest, lockfile) {
  const development = developmentOnly(lockfile)
  const kept = (sbom.components ?? []).filter(
    ({ name, version }) => !development.has(`${name}@${version}`),
  )
  const refs = new Set([sbom.metadata.component['bom-ref'], ...kept.map((c) => c['bom-ref'])])
  return {
    ...sbom,
    metadata: { ...sbom.metadata, component: { ...sbom.metadata.component, name: manifest.name } },
    components: kept,
    dependencies: (sbom.dependencies ?? [])
      .filter(({ ref }) => refs.has(ref))
      .map((entry) => ({
        ...entry,
        dependsOn: (entry.dependsOn ?? []).filter((r) => refs.has(r)),
      })),
  }
}

/**
 * Reasons an SBOM cannot stand for the production build: wrong format or
 * root, or a production dependency missing or at another version than the
 * lockfile installs.
 */
export function sbomProblems(sbom, manifest, lockfile) {
  const problems = []
  if (sbom?.bomFormat !== 'CycloneDX') problems.push('bomFormat is not CycloneDX')
  const root = `pkg:npm/${manifest.name}@${manifest.version}`
  if (sbom?.metadata?.component?.purl !== root)
    problems.push(`metadata.component.purl is not ${root}`)
  const components = Array.isArray(sbom?.components) ? sbom.components : []
  const present = new Set(components.map(({ name, version }) => `${name}@${version}`))
  const direct = Object.keys(manifest.dependencies ?? {})
  for (const name of direct) {
    const version = lockfile.packages?.[`${LOCK_PREFIX}${name}`]?.version
    if (version === undefined) problems.push(`${name} is not in the lockfile`)
    else if (!present.has(`${name}@${version}`)) problems.push(`${name}@${version} is missing`)
  }
  return problems
}
