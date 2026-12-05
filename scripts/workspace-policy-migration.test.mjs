/** Exercise migration 0027: the workspace policy table, the session strong sign-in marker and the absolute session cap. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, it } from 'node:test'

const directory = new URL('../migrations/', import.meta.url)
const NAME = '0027_workspace_policy.sql'
const migration = readFileSync(new URL(NAME, directory), 'utf8')
const DAY_MS = 86_400_000
/** SESSION_ABSOLUTE_LIFETIME_SECONDS in src/shared/constants.ts, in milliseconds. */
const LIFETIME_MS = 30 * DAY_MS
const NOW = 1_800_000_000_000
const databases = []
function database() {
  const db = new DatabaseSync(':memory:')
  databases.push(db)
  db.exec('PRAGMA foreign_keys = ON')
  const prerequisites = readdirSync(directory)
    .filter((name) => /^00\d\d_.*\.sql$/.test(name) && name < NAME)
    .toSorted((left, right) => left.localeCompare(right))
  for (const name of prerequisites) db.exec(readFileSync(new URL(name, directory), 'utf8'))
  db.prepare(
    'INSERT INTO user(id,name,email,email_verified,membership_cohort,created_at,updated_at) VALUES(?,?,?,?,?,?,?)',
  ).run('person', 'Person', 'person@example.test', 1, 'private', 1, 1)
  return db
}
function session(db, id, createdAt, expiresAt) {
  db.prepare(
    'INSERT INTO session(id,expires_at,token,created_at,updated_at,user_id) VALUES(?,?,?,?,?,?)',
  ).run(id, expiresAt, id, createdAt, createdAt, 'person')
}
afterEach(() => {
  for (const db of databases) db.close()
  databases.length = 0
})
describe('workspace policy migration', () => {
  it('caps older sessions at 30 days from sign-in and leaves younger ones alone', () => {
    const db = database()
    session(db, 'young', NOW - DAY_MS, NOW + 6 * DAY_MS)
    session(db, 'near-end', NOW - 27 * DAY_MS, NOW + 6 * DAY_MS)
    session(db, 'too-old', NOW - 40 * DAY_MS, NOW + 6 * DAY_MS)
    db.exec(migration)
    const rows = db.prepare('SELECT id, created_at, expires_at FROM session ORDER BY id').all()
    assert.deepEqual(
      rows.map((row) => [row.id, row.expires_at]),
      [
        ['near-end', NOW - 27 * DAY_MS + LIFETIME_MS],
        ['too-old', NOW - 40 * DAY_MS + LIFETIME_MS],
        ['young', NOW + 6 * DAY_MS],
      ],
    )
    assert.ok(rows.find((row) => row.id === 'too-old').expires_at < NOW)
    // Nothing recorded how existing sessions signed in, so none counts as strong.
    const markers = db.prepare('SELECT DISTINCT strong_sign_in_at AS marker FROM session').all()
    assert.deepEqual(
      markers.map((row) => row.marker),
      [null],
    )
  })

  it('stores one boolean policy per workspace and drops it with the workspace', () => {
    const db = database()
    db.exec(migration)
    db.prepare(
      'INSERT INTO organization(id,name,slug,created_at,creation_owner_id,creation_kind) VALUES(?,?,?,?,?,?)',
    ).run('team', 'Team', 'team', 1, 'person', 'shared')
    db.prepare(
      'INSERT INTO workspace_policy(organization_id,requires_strong_sign_in,updated_at) VALUES(?,?,?)',
    ).run('team', 1, NOW)
    assert.throws(() =>
      db
        .prepare(
          'INSERT INTO workspace_policy(organization_id,requires_strong_sign_in,updated_at) VALUES(?,?,?)',
        )
        .run('team', 0, NOW),
    )
    assert.throws(() =>
      db
        .prepare(
          'UPDATE workspace_policy SET requires_strong_sign_in = 2 WHERE organization_id = ?',
        )
        .run('team'),
    )
    assert.throws(() =>
      db
        .prepare(
          'INSERT INTO workspace_policy(organization_id,requires_strong_sign_in,updated_at) VALUES(?,?,?)',
        )
        .run('missing', 1, NOW),
    )
    db.prepare('DELETE FROM organization WHERE id = ?').run('team')
    assert.equal(db.prepare('SELECT count(*) AS n FROM workspace_policy').get().n, 0)
  })
})
