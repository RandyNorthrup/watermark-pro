import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createFilesystemSandbox, SandboxError } from './sandbox'

describe('MCP filesystem realpath sandbox', () => {
  let root: string
  let allowedDir: string
  let siblingDir: string

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-mcp-sandbox-'))
    allowedDir = path.join(root, 'pictures')
    siblingDir = path.join(root, 'pictures-secret')
    await mkdir(allowedDir, { recursive: true })
    await mkdir(siblingDir, { recursive: true })
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('fails closed when no allowed directories are configured', async () => {
    const file = path.join(allowedDir, 'photo.jpg')
    await writeFile(file, 'data')
    const sandbox = await createFilesystemSandbox([])
    await expect(sandbox.resolveInputPath(file)).rejects.toThrow(SandboxError)
    await expect(sandbox.resolveOutputPath(path.join(allowedDir, 'out.jpg'))).rejects.toThrow(
      SandboxError,
    )
  })

  it('allows files inside the approved directory and blocks traversal, prefix tricks, and symlink escapes', async () => {
    const inside = path.join(allowedDir, 'shoot', 'photo.jpg')
    const outside = path.join(siblingDir, 'private.jpg')
    await mkdir(path.dirname(inside), { recursive: true })
    await writeFile(inside, 'ok')
    await writeFile(outside, 'secret')

    const fileEscape = path.join(allowedDir, 'escape.jpg')
    const dirEscape = path.join(allowedDir, 'escape-dir')
    await symlink(outside, fileEscape)
    await symlink(siblingDir, dirEscape)

    const sandbox = await createFilesystemSandbox([allowedDir])
    expect(await sandbox.resolveInputPath(inside)).toBe(await sandbox.resolveInputPath(inside))
    await expect(sandbox.resolveInputPath(outside)).rejects.toThrow(SandboxError)
    await expect(
      sandbox.resolveInputPath(path.join(allowedDir, '..', 'pictures-secret', 'private.jpg')),
    ).rejects.toThrow(SandboxError)
    await expect(sandbox.resolveInputPath(fileEscape)).rejects.toThrow(SandboxError)
    await expect(sandbox.resolveInputPath(path.join(dirEscape, 'private.jpg'))).rejects.toThrow(
      SandboxError,
    )
    await expect(sandbox.resolveOutputPath(fileEscape)).rejects.toThrow(SandboxError)
    await expect(
      sandbox.resolveOutputPath(path.join(dirEscape, 'watermarked.jpg')),
    ).rejects.toThrow(SandboxError)
  })

  it('protects source originals from in-place overwrite unless explicitly requested', async () => {
    const source = path.join(allowedDir, 'original.jpg')
    const output = path.join(allowedDir, 'exports', 'original-watermarked.jpg')
    await writeFile(source, 'original')
    const sandbox = await createFilesystemSandbox([allowedDir])

    await expect(sandbox.resolveOutputPath(source, { sourcePath: source })).rejects.toThrow(
      SandboxError,
    )
    expect(
      await sandbox.resolveOutputPath(source, { sourcePath: source, allowOverwrite: true }),
    ).toBeTruthy()
    expect(await sandbox.resolveOutputPath(output, { sourcePath: source })).toContain(
      'original-watermarked.jpg',
    )
  })
})
