/**
 * Default editor subject. This is the same licensed coast photograph shown on
 * the landing page, so the public preview and first editor canvas agree.
 */
import { SAMPLE_SCENE_PATH } from '../../shared/constants'
import { UserFacingError } from './user-facing-error'

/** Decode a fresh bitmap because renderers take ownership and close it. */
export async function createSamplePhoto(): Promise<ImageBitmap> {
  const response = await fetch(SAMPLE_SCENE_PATH)
  if (!response.ok) {
    throw new UserFacingError('errors.client.samplePhotoFailed')
  }
  return await createImageBitmap(await response.blob())
}
