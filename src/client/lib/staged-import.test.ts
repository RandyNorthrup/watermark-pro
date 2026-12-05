import { afterEach, describe, expect, it, vi } from 'vitest'

import { importInStages } from './staged-import'

afterEach(() => {
  vi.unstubAllGlobals()
})

async function loadAnswer(): Promise<number> {
  await Promise.resolve()
  return 42
}

/** Records every stage, load and yield in the order they happen. */
function recorder() {
  const events: string[] = []
  vi.stubGlobal('scheduler', {
    yield: () => {
      events.push('yield')
      return Promise.resolve()
    },
  })
  return events
}

describe('importInStages', () => {
  it('imports each stage in its own task, in order, before the module itself', async () => {
    const events = recorder()
    const loaded = await importInStages(
      [
        async () => {
          events.push('engine')
          await Promise.resolve()
        },
        async () => {
          events.push('designer')
          await Promise.resolve()
        },
      ],
      async () => {
        events.push('tool')
        await Promise.resolve()
        return { Tool: 'tool module' }
      },
    )
    expect(loaded).toEqual({ Tool: 'tool module' })
    expect(events).toEqual(['engine', 'yield', 'designer', 'yield', 'tool'])
  })

  it('starts a stage only after the one before it has loaded', async () => {
    const events = recorder()
    const first = Promise.withResolvers<undefined>()
    const pending = importInStages(
      [
        async () => {
          events.push('first started')
          await first.promise
          events.push('first loaded')
        },
        async () => {
          events.push('second started')
          await Promise.resolve()
        },
      ],
      async () => {
        await Promise.resolve()
        return 'module'
      },
    )
    await Promise.resolve()
    expect(events).toEqual(['first started'])
    first.resolve(undefined)
    await expect(pending).resolves.toBe('module')
    expect(events).toEqual(['first started', 'first loaded', 'yield', 'second started', 'yield'])
  })

  it('stops at a failed stage and never imports the module', async () => {
    recorder()
    const load = vi.fn(async () => {
      await Promise.resolve()
      return 'module'
    })
    await expect(
      importInStages(
        [
          async () => {
            await Promise.reject(new Error('Stage failed to load.'))
          },
        ],
        load,
      ),
    ).rejects.toThrow('Stage failed to load.')
    expect(load).not.toHaveBeenCalled()
  })

  it('imports the module directly when it has no stages', async () => {
    const events = recorder()
    await expect(importInStages([], loadAnswer)).resolves.toBe(42)
    expect(events).toEqual([])
  })
})
