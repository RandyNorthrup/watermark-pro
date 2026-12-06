/**
 * Builds the OpenAPI 3.1 specification for the Lumafoil Public API (`/api/v1/*`)
 * directly from shared Zod schemas so documented request/response contracts
 * cannot drift from runtime validation.
 */
import { z } from 'zod'

import {
  assetDtoSchema,
  assetListResponseSchema,
  photoDeleteRequestSchema,
  photoDeleteResponseSchema,
  photoDtoSchema,
  photoListResponseSchema,
  shareCreateRequestSchema,
  shareDtoSchema,
  shareListResponseSchema,
} from '../../shared/api'
import { type ApiTokenScope, v1WorkspaceResponseSchema } from '../../shared/api-tokens'
import {
  saveWatermarkRequestSchema,
  watermarkDtoSchema,
  watermarkListResponseSchema,
  watermarkLockRequestSchema,
} from '../../shared/api-watermark'
import {
  contentMoveSchema,
  folderCreateSchema,
  folderDtoSchema,
  folderListSchema,
  folderUpdateSchema,
} from '../../shared/folders'

const OPENAPI_VERSION = '3.1.0'
const API_VERSION = '1.0.0'

function schemaComponent(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { unrepresentable: 'any' })
  const copy: Record<string, unknown> = { ...json }
  delete copy['$schema']
  return copy
}

function bearerSecurity(scope: ApiTokenScope): readonly Record<string, readonly string[]>[] {
  return [{ bearerAuth: [scope] }]
}

/** Generates the JSON OpenAPI 3.1 document for the given deployment origin. */
export function buildV1OpenApiDocument(appUrl: string): Record<string, unknown> {
  const origin = new URL(appUrl).origin
  return {
    openapi: OPENAPI_VERSION,
    info: {
      title: 'Lumafoil Public API',
      version: API_VERSION,
      description:
        'Scoped workspace API for Pro and Team automations and the @lumafoil/mcp server. Photos are watermarked on-device; only watermarked outputs and brand assets are uploaded.',
    },
    servers: [{ url: `${origin}/api/v1` }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'Lumafoil Workspace API Token (lf_live_...)',
        },
      },
      schemas: {
        WorkspaceInfo: schemaComponent(v1WorkspaceResponseSchema),
        WatermarkPreset: schemaComponent(watermarkDtoSchema),
        WatermarkPresetList: schemaComponent(watermarkListResponseSchema),
        SaveWatermarkPresetRequest: schemaComponent(saveWatermarkRequestSchema),
        LockWatermarkPresetRequest: schemaComponent(watermarkLockRequestSchema),
        LogoAsset: schemaComponent(assetDtoSchema),
        LogoAssetList: schemaComponent(assetListResponseSchema),
        Folder: schemaComponent(folderDtoSchema),
        FolderList: schemaComponent(folderListSchema),
        CreateFolderRequest: schemaComponent(folderCreateSchema),
        RenameFolderRequest: schemaComponent(folderUpdateSchema),
        MoveFolderItemsRequest: schemaComponent(contentMoveSchema),
        Photo: schemaComponent(photoDtoSchema),
        PhotoList: schemaComponent(photoListResponseSchema),
        DeletePhotosRequest: schemaComponent(photoDeleteRequestSchema),
        DeletePhotosResponse: schemaComponent(photoDeleteResponseSchema),
        ShareLink: schemaComponent(shareDtoSchema),
        ShareLinkList: schemaComponent(shareListResponseSchema),
        CreateShareRequest: schemaComponent(shareCreateRequestSchema),
      },
    },
    paths: {
      '/workspace': {
        get: {
          operationId: 'getWorkspace',
          summary: 'Read workspace metadata, plan tier, capacity, and storage usage',
          security: bearerSecurity('workspace:read'),
          responses: {
            '200': {
              description: 'Workspace summary',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WorkspaceInfo' },
                },
              },
            },
          },
        },
      },
      '/presets': {
        get: {
          operationId: 'listPresets',
          summary: 'List saved watermark presets',
          security: bearerSecurity('presets:read'),
          responses: {
            '200': {
              description: 'Preset list',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WatermarkPresetList' },
                },
              },
            },
          },
        },
        post: {
          operationId: 'createPreset',
          summary: 'Create a watermark preset',
          security: bearerSecurity('presets:write'),
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SaveWatermarkPresetRequest' },
              },
            },
          },
          responses: {
            '201': {
              description: 'Created preset',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WatermarkPreset' },
                },
              },
            },
          },
        },
      },
      '/presets/{id}': {
        get: {
          operationId: 'getPreset',
          summary: 'Get a single watermark preset',
          security: bearerSecurity('presets:read'),
          responses: { '200': { description: 'Preset' } },
        },
        put: {
          operationId: 'updatePreset',
          summary: 'Update an unlocked watermark preset',
          security: bearerSecurity('presets:write'),
          responses: { '200': { description: 'Updated preset' } },
        },
        delete: {
          operationId: 'deletePreset',
          summary: 'Delete an unlocked watermark preset',
          security: bearerSecurity('presets:write'),
          responses: { '204': { description: 'Deleted' } },
        },
      },
      '/presets/{id}/lock': {
        patch: {
          operationId: 'setPresetLock',
          summary: 'Lock or unlock a brand preset (Team owner/admin)',
          security: bearerSecurity('presets:lock'),
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LockWatermarkPresetRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Updated preset lock state',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WatermarkPreset' },
                },
              },
            },
          },
        },
      },
      '/logos': {
        get: {
          operationId: 'listLogos',
          summary: 'List brand logo assets',
          security: bearerSecurity('logos:read'),
          responses: { '200': { description: 'Logo list' } },
        },
        post: {
          operationId: 'uploadLogo',
          summary: 'Upload a brand logo asset (multipart/form-data)',
          security: bearerSecurity('logos:write'),
          responses: { '201': { description: 'Uploaded logo' } },
        },
      },
      '/logos/{id}/file': {
        get: {
          operationId: 'downloadLogo',
          summary: 'Download a brand logo binary',
          security: bearerSecurity('logos:read'),
          responses: { '200': { description: 'Logo binary' } },
        },
      },
      '/logos/{id}': {
        delete: {
          operationId: 'deleteLogo',
          summary: 'Delete a brand logo asset',
          security: bearerSecurity('logos:write'),
          responses: { '204': { description: 'Deleted' } },
        },
      },
      '/folders': {
        get: {
          operationId: 'listFolders',
          summary: 'List photo or preset folders',
          security: bearerSecurity('folders:read'),
          responses: { '200': { description: 'Folder list' } },
        },
        post: {
          operationId: 'createFolder',
          summary: 'Create a folder',
          security: bearerSecurity('folders:write'),
          responses: { '201': { description: 'Created folder' } },
        },
      },
      '/folders/{id}': {
        patch: {
          operationId: 'renameFolder',
          summary: 'Rename a folder',
          security: bearerSecurity('folders:write'),
          responses: { '200': { description: 'Renamed folder' } },
        },
        delete: {
          operationId: 'deleteFolder',
          summary: 'Delete a folder',
          security: bearerSecurity('folders:write'),
          responses: { '204': { description: 'Deleted' } },
        },
      },
      '/folders/move': {
        post: {
          operationId: 'moveFolderItems',
          summary: 'Move photos or presets into a folder',
          security: bearerSecurity('folders:write'),
          responses: { '200': { description: 'Items moved' } },
        },
      },
      '/photos': {
        get: {
          operationId: 'listPhotos',
          summary: 'List saved watermarked photos',
          security: bearerSecurity('photos:read'),
          responses: { '200': { description: 'Photo list' } },
        },
        post: {
          operationId: 'uploadWatermarkedPhoto',
          summary: 'Upload a watermarked output image and thumbnail (never raw originals)',
          security: bearerSecurity('photos:write'),
          responses: { '201': { description: 'Uploaded photo' } },
        },
      },
      '/photos/{id}/file': {
        get: {
          operationId: 'downloadPhoto',
          summary: 'Download a saved watermarked photo',
          security: bearerSecurity('photos:read'),
          responses: { '200': { description: 'Photo binary' } },
        },
      },
      '/photos/{id}/thumbnail': {
        get: {
          operationId: 'downloadPhotoThumbnail',
          summary: 'Download a saved photo thumbnail',
          security: bearerSecurity('photos:read'),
          responses: { '200': { description: 'Thumbnail binary' } },
        },
      },
      '/photos/delete': {
        post: {
          operationId: 'deletePhotos',
          summary: 'Bulk-delete saved watermarked photos',
          security: bearerSecurity('photos:delete'),
          responses: { '200': { description: 'Deleted count' } },
        },
      },
      '/shares': {
        get: {
          operationId: 'listShares',
          summary: 'List workspace share links',
          security: bearerSecurity('shares:read'),
          responses: { '200': { description: 'Share list' } },
        },
        post: {
          operationId: 'createShare',
          summary: 'Create an expiring share link for saved watermarked photos',
          security: bearerSecurity('shares:write'),
          responses: { '201': { description: 'Created share link' } },
        },
      },
      '/shares/{id}': {
        delete: {
          operationId: 'revokeShare',
          summary: 'Revoke a share link',
          security: bearerSecurity('shares:write'),
          responses: { '204': { description: 'Revoked' } },
        },
      },
      '/audit': {
        get: {
          operationId: 'listAuditLog',
          summary: 'Query workspace audit log (Team owner/admin)',
          security: bearerSecurity('audit:read'),
          responses: { '200': { description: 'Audit page' } },
        },
      },
    },
  }
}
