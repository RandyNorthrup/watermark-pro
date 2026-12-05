import { yieldToMain } from './yield-to-main'

/**
 * Imports `load` after each of `stages`, one stage at a time with a yield in
 * between. Importing a module evaluates every module it needs that has not run
 * yet in one main-thread task, so a large tool evaluated whole blocked a phone
 * for 40–80 ms; importing the modules it is built on first, in order, splits
 * that work into a task per stage (production-readiness §1a). The stages must
 * be modules the tool imports anyway, so nothing extra loads; with the files
 * already requested (`hintToolModules`), each stage only waits for its own
 * downloads.
 */
export async function importInStages<T>(
  stages: readonly (() => Promise<unknown>)[],
  load: () => Promise<T>,
): Promise<T> {
  for (const stage of stages) {
    await stage()
    await yieldToMain()
  }
  return await load()
}
