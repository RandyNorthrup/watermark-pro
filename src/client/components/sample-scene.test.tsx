import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SampleScene } from './sample-scene'
import { SAMPLE_SCENE_PATH, SAMPLE_SCENE_ROUTES } from '../../shared/constants'

const APP_ROUTES = '../routes/app/'
const byName = (first: string, second: string) => first.localeCompare(second)
const appRouteSources = import.meta.glob<string>('../routes/app/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

describe('SampleScene', () => {
  it('renders the image at its intrinsic size with a high fetch priority', () => {
    render(<SampleScene className="rounded" />)
    const image = screen.getByRole('img', { name: /sample scene/i })
    expect(image).toHaveAttribute('src', SAMPLE_SCENE_PATH)
    expect(image).toHaveAttribute('width', '960')
    expect(image).toHaveAttribute('height', '640')
    expect(image).toHaveAttribute('fetchpriority', 'high')
    expect(image).toHaveClass('rounded')
  })

  it('is listed for exactly the app routes that paint it, so the skeleton paints it first', () => {
    const painting = Object.entries(appRouteSources)
      .filter(([file, source]) => !file.endsWith('.test.tsx') && source.includes('<SampleScene'))
      .map(([file]) => file.slice(APP_ROUTES.length, -'.tsx'.length))
    expect(painting.toSorted(byName)).toEqual(SAMPLE_SCENE_ROUTES.toSorted(byName))
  })
})
