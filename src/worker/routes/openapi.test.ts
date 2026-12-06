import { describe, expect, it } from 'vitest'

import { buildV1OpenApiDocument } from './openapi'

describe('OpenAPI 3.1 v1 document', () => {
  it('generates component schemas from shared Zod contracts and covers every v1 resource group', () => {
    const document = buildV1OpenApiDocument('https://lumafoil.com/some/path')
    expect(document['openapi']).toBe('3.1.0')
    expect(document['servers']).toEqual([{ url: 'https://lumafoil.com/api/v1' }])
    const components = document['components'] as { schemas: Record<string, unknown> }
    expect(Object.keys(components.schemas)).toEqual(
      expect.arrayContaining([
        'WorkspaceInfo',
        'WatermarkPreset',
        'LogoAsset',
        'Folder',
        'Photo',
        'ShareLink',
      ]),
    )
    const paths = document['paths'] as Record<string, unknown>
    expect(Object.keys(paths)).toEqual(
      expect.arrayContaining([
        '/workspace',
        '/presets',
        '/presets/{id}',
        '/presets/{id}/lock',
        '/logos',
        '/folders',
        '/photos',
        '/shares',
        '/audit',
      ]),
    )
  })
})
