/**
 * Filesystem realpath sandbox for `@lumafoil/mcp`.
 *
 * Every local input or output path is resolved through `fs.realpath()` (or the
 * nearest existing ancestor for new output files) and refused unless it stays
 * strictly inside a user-approved `--allowed-dir` root. Symlink escapes,
 * directory-prefix tricks, and accidental overwrites of source originals are
 * all refused fail-closed.
 */
import { lstat, realpath } from 'node:fs/promises'
import path from 'node:path'

export class SandboxError extends Error {
  override readonly name = 'SandboxError'
}

function isWithinRoot(candidate: string, root: string): boolean {
  if (candidate === root) {
    return true
  }
  const normalizedRoot = root.endsWith(path.sep) ? root : `${root}${path.sep}`
  return candidate.startsWith(normalizedRoot)
}

async function resolveExistingOrAncestor(targetPath: string): Promise<string> {
  const absolute = path.resolve(targetPath)
  try {
    return await realpath(absolute)
  } catch {
    // Walk upward until an existing directory is found, then re-join trailing segments.
    const trailing: string[] = []
    let current = absolute
    for (let parent = path.dirname(current); parent !== current; parent = path.dirname(current)) {
      trailing.unshift(path.basename(current))
      current = parent
      try {
        const resolvedParent = await realpath(current)
        return path.join(resolvedParent, ...trailing)
      } catch {
        // Continue walking up toward an existing ancestor.
      }
    }
    throw new SandboxError('Target path does not have an accessible parent directory.')
  }
}

export interface FilesystemSandbox {
  readonly allowedRoots: readonly string[]
  /** Resolves and validates an existing readable local file or directory. */
  resolveInputPath(inputPath: string): Promise<string>
  /**
   * Resolves and validates a writable output file path, refusing symlink
   * targets and in-place overwrites of `sourcePath` unless `allowOverwrite` is true.
   */
  resolveOutputPath(
    outputPath: string,
    options?: {
      readonly sourcePath?: string | undefined
      readonly allowOverwrite?: boolean | undefined
    },
  ): Promise<string>
}

/**
 * Creates a fail-closed filesystem sandbox from user-approved directories.
 * Every configured root must exist and resolve to a real directory.
 */
export async function createFilesystemSandbox(
  rawDirectories: readonly string[],
): Promise<FilesystemSandbox> {
  const resolvedRoots: string[] = []
  for (const rawDirectory of rawDirectories) {
    const trimmed = rawDirectory.trim()
    if (trimmed.length === 0) {
      continue
    }
    const resolved = await realpath(path.resolve(trimmed))
    const info = await lstat(resolved)
    if (!info.isDirectory()) {
      throw new SandboxError(`Allowed path is not a directory: ${trimmed}`)
    }
    if (!resolvedRoots.includes(resolved)) {
      resolvedRoots.push(resolved)
    }
  }

  function assertAllowed(resolvedPath: string): void {
    if (resolvedRoots.length === 0) {
      throw new SandboxError(
        'Local file access is disabled. Start @lumafoil/mcp with one or more --allowed-dir paths.',
      )
    }
    if (resolvedRoots.every((root) => !isWithinRoot(resolvedPath, root))) {
      throw new SandboxError('Path is outside the directories allowed by --allowed-dir.')
    }
  }

  return {
    allowedRoots: resolvedRoots,

    async resolveInputPath(inputPath) {
      const trimmed = inputPath.trim()
      if (trimmed.length === 0) {
        throw new SandboxError('Input path must not be empty.')
      }
      const resolved = await realpath(path.resolve(trimmed))
      assertAllowed(resolved)
      return resolved
    },

    async resolveOutputPath(outputPath, options) {
      const trimmed = outputPath.trim()
      if (trimmed.length === 0) {
        throw new SandboxError('Output path must not be empty.')
      }
      const absolute = path.resolve(trimmed)
      // Refuse writing through an existing symlink so an attacker cannot redirect writes.
      try {
        const stat = await lstat(absolute)
        if (stat.isSymbolicLink()) {
          throw new SandboxError('Refusing to write through a symbolic link.')
        }
      } catch (error) {
        if (error instanceof SandboxError) {
          throw error
        }
        // Output file does not exist yet — expected for normal watermarked exports.
      }
      const resolved = await resolveExistingOrAncestor(absolute)
      assertAllowed(resolved)
      if (options?.sourcePath !== undefined && options.allowOverwrite !== true) {
        const resolvedSource = await realpath(path.resolve(options.sourcePath))
        if (resolved === resolvedSource) {
          throw new SandboxError(
            'Refusing to overwrite the original file in place. Choose a different outputPath or pass allowOverwrite: true.',
          )
        }
      }
      return resolved
    },
  }
}
