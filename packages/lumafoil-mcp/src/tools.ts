/**
 * Complete tool, resource, and prompt registry for `@lumafoil/mcp`.
 *
 * Kept transport-agnostic so every tool schema, MCP safety annotation,
 * resource URI, and prompt template can be exercised directly in unit tests
 * as well as mounted onto `@modelcontextprotocol/sdk`'s `McpServer`.
 */
import { z } from 'zod'

import { watermarkSpecSchema } from '../../../src/shared/watermark'
import type { LumafoilApiClient } from './api-client'
import {
  createLogoCache,
  type LogoCache,
  runWatermarkBatch,
  runWatermarkImage,
  runWatermarkPdf,
} from './batch'
import { MCP_SHARE_EXPIRY_DAYS } from './constants'
import type { FilesystemSandbox } from './sandbox'

export interface McpToolAnnotations {
  readonly readOnlyHint: boolean
  readonly destructiveHint: boolean
  readonly idempotentHint: boolean
  readonly openWorldHint: boolean
}

export interface McpToolDefinition<TSchema extends z.ZodType = z.ZodType> {
  readonly name: string
  readonly title: string
  readonly description: string
  readonly inputSchema: TSchema
  readonly annotations: McpToolAnnotations
  readonly execute: (input: z.infer<TSchema>) => Promise<unknown>
}

export interface McpPromptMessage {
  readonly role: 'user'
  readonly content: {
    readonly type: 'text'
    readonly text: string
  }
}

export interface McpPromptDefinition {
  readonly name: string
  readonly description: string
  readonly arguments: readonly {
    readonly name: string
    readonly description: string
    readonly required: boolean
  }[]
  readonly build: (args: Record<string, string | undefined>) => readonly McpPromptMessage[]
}

export interface McpResourceResult {
  readonly uri: string
  readonly mimeType: 'application/json'
  readonly text: string
}

const READ_ONLY: McpToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

const CREATE_REMOTE: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
}

const UPDATE_REMOTE: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

const DESTRUCTIVE_REMOTE: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
}

const LOCAL_PROCESSING: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
}

const folderKindSchema = z.enum(['photo', 'preset'])
const outputFormatSchema = z.enum(['jpeg', 'png', 'webp'])
const shareExpirySchema = z.union([
  z.literal(MCP_SHARE_EXPIRY_DAYS.day),
  z.literal(MCP_SHARE_EXPIRY_DAYS.week),
  z.literal(MCP_SHARE_EXPIRY_DAYS.month),
])
const MAX_QUALITY = 100
const MIN_QUALITY = 1
const MAX_PRESET_NAME = 80
const MAX_SHARE_TITLE = 120
const MAX_SHARE_PHOTOS = 100
const MAX_DELETE_PHOTOS = 100
const MAX_MOVE_ITEMS = 100

const nonEmptyIdSchema = z.string().min(1)
const moveItemSchema = z
  .object({
    id: nonEmptyIdSchema,
    expectedFolderRevision: z.number().int().min(0),
    expectedFolderVersionId: z.string().nullable(),
  })
  .strict()
const moveItemsArraySchema = z.array(moveItemSchema).min(1).max(MAX_MOVE_ITEMS)
const photoDeleteIdsSchema = z.array(nonEmptyIdSchema).min(1).max(MAX_DELETE_PHOTOS)
const sharePhotoIdsSchema = z.array(nonEmptyIdSchema).min(1).max(MAX_SHARE_PHOTOS)

export interface McpToolRuntime {
  readonly client: LumafoilApiClient
  readonly sandbox: FilesystemSandbox
  readonly logos?: LogoCache | undefined
}

function defineTool<TSchema extends z.ZodType>(
  definition: McpToolDefinition<TSchema>,
): McpToolDefinition {
  return definition
}

/** Builds all 18 Lumafoil MCP tools bound to a client and filesystem sandbox. */
export function createLumafoilMcpTools(runtime: McpToolRuntime): readonly McpToolDefinition[] {
  const logos = runtime.logos ?? createLogoCache(runtime.client)
  const deps = { client: runtime.client, sandbox: runtime.sandbox, logos }

  return [
    defineTool({
      name: 'lumafoil_workspace_info',
      title: 'Workspace Info',
      description:
        'Return active workspace plan, granted token scopes, and storage/preset quota usage.',
      inputSchema: z.object({}).strict(),
      annotations: READ_ONLY,
      execute: async () => await runtime.client.getWorkspace(),
    }),

    defineTool({
      name: 'lumafoil_list_presets',
      title: 'List Watermark Presets',
      description:
        'List saved workspace watermark presets, optionally filtered by folderId, kind, or lock state.',
      inputSchema: z
        .object({
          folderId: z.string().nullable().optional(),
          kind: z.enum(['text', 'image', 'shape', 'symbol', 'qr']).optional(),
          lockedOnly: z.boolean().optional(),
        })
        .strict(),
      annotations: READ_ONLY,
      execute: async (input) => {
        const presets = await runtime.client.listPresets()
        return presets.filter((preset) => {
          if (input.folderId !== undefined && preset.folderId !== input.folderId) return false
          if (input.kind !== undefined && preset.spec.kind !== input.kind) return false
          if (input.lockedOnly === true && !('isLocked' in preset && preset.isLocked === true)) {
            return false
          }
          return true
        })
      },
    }),

    defineTool({
      name: 'lumafoil_get_preset',
      title: 'Get Watermark Preset',
      description: 'Fetch a single watermark preset specification and metadata by ID.',
      inputSchema: z.object({ presetId: nonEmptyIdSchema }).strict(),
      annotations: READ_ONLY,
      execute: async (input) => await runtime.client.getPreset(input.presetId),
    }),

    defineTool({
      name: 'lumafoil_create_preset',
      title: 'Create Watermark Preset',
      description:
        'Create a reusable workspace watermark preset (text, shape, symbol, QR, or logo).',
      inputSchema: z
        .object({
          name: z.string().trim().min(1).max(MAX_PRESET_NAME),
          spec: watermarkSpecSchema,
          folderId: z.string().nullable().optional(),
        })
        .strict(),
      annotations: CREATE_REMOTE,
      execute: async (input) =>
        await runtime.client.createPreset({
          name: input.name,
          spec: input.spec,
          ...(input.folderId !== undefined && { folderId: input.folderId }),
        }),
    }),

    defineTool({
      name: 'lumafoil_update_preset',
      title: 'Update Watermark Preset',
      description:
        'Update an unlocked workspace watermark preset with optional optimistic-concurrency check.',
      inputSchema: z
        .object({
          presetId: nonEmptyIdSchema,
          name: z.string().trim().min(1).max(MAX_PRESET_NAME),
          spec: watermarkSpecSchema,
          expectedUpdatedAt: z.string().optional(),
        })
        .strict(),
      annotations: UPDATE_REMOTE,
      execute: async (input) =>
        await runtime.client.updatePreset(input.presetId, {
          name: input.name,
          spec: input.spec,
          ...(input.expectedUpdatedAt !== undefined && {
            expectedUpdatedAt: input.expectedUpdatedAt,
          }),
        }),
    }),

    defineTool({
      name: 'lumafoil_delete_preset',
      title: 'Delete Watermark Preset',
      description: 'Delete an unlocked watermark preset from the workspace library.',
      inputSchema: z.object({ presetId: nonEmptyIdSchema }).strict(),
      annotations: DESTRUCTIVE_REMOTE,
      execute: async (input) => {
        await runtime.client.deletePreset(input.presetId)
        return { deleted: true, presetId: input.presetId }
      },
    }),

    defineTool({
      name: 'lumafoil_list_folders',
      title: 'List Workspace Folders',
      description: 'List photo or watermark preset folders in the active workspace.',
      inputSchema: z.object({ kind: folderKindSchema }).strict(),
      annotations: READ_ONLY,
      execute: async (input) => await runtime.client.listFolders(input.kind),
    }),

    defineTool({
      name: 'lumafoil_create_folder',
      title: 'Create Workspace Folder',
      description: 'Create a folder for watermarked gallery photos or watermark presets.',
      inputSchema: z
        .object({
          kind: folderKindSchema,
          name: z.string().trim().min(1).max(MAX_PRESET_NAME),
          parentId: z.string().nullable().default(null),
          id: nonEmptyIdSchema.optional(),
        })
        .strict(),
      annotations: CREATE_REMOTE,
      execute: async (input) =>
        await runtime.client.createFolder({
          id: input.id ?? crypto.randomUUID(),
          kind: input.kind,
          name: input.name,
          parentId: input.parentId,
        }),
    }),

    defineTool({
      name: 'lumafoil_move_items',
      title: 'Move Photos or Presets into Folder',
      description:
        'Move one or more photos or watermark presets into a target folder (or root when folderId is null).',
      inputSchema: z
        .object({
          kind: folderKindSchema,
          folderId: z.string().nullable(),
          items: moveItemsArraySchema,
        })
        .strict(),
      annotations: UPDATE_REMOTE,
      execute: async (input) => await runtime.client.moveItems(input),
    }),

    defineTool({
      name: 'lumafoil_watermark_image',
      title: 'Watermark Local Image On-Device',
      description:
        'Apply a workspace watermark preset to a local image inside --allowed-dir completely on-device. Original files never leave your machine; set saveToGallery: true to upload only the watermarked output.',
      inputSchema: z
        .object({
          inputPath: nonEmptyIdSchema,
          outputPath: nonEmptyIdSchema.optional(),
          presetId: nonEmptyIdSchema,
          format: outputFormatSchema.optional(),
          quality: z.number().int().min(MIN_QUALITY).max(MAX_QUALITY).optional(),
          allowOverwrite: z.boolean().optional(),
          saveToGallery: z.boolean().optional(),
          folderId: z.string().nullable().optional(),
        })
        .strict(),
      annotations: LOCAL_PROCESSING,
      execute: async (input) => await runWatermarkImage(deps, input),
    }),

    defineTool({
      name: 'lumafoil_watermark_batch',
      title: 'Batch Watermark Local Folder On-Device',
      description:
        'Apply a workspace watermark preset to every JPEG/PNG/WebP image in an approved local directory on-device. Optionally save outputs to the workspace gallery and create a single expiring client share link.',
      inputSchema: z
        .object({
          inputDir: nonEmptyIdSchema,
          outputDir: nonEmptyIdSchema.optional(),
          presetId: nonEmptyIdSchema,
          format: outputFormatSchema.optional(),
          quality: z.number().int().min(MIN_QUALITY).max(MAX_QUALITY).optional(),
          saveToGallery: z.boolean().optional(),
          folderId: z.string().nullable().optional(),
          createShareTitle: z.string().trim().min(1).max(MAX_SHARE_TITLE).optional(),
          shareExpiresInDays: shareExpirySchema.optional(),
        })
        .strict(),
      annotations: LOCAL_PROCESSING,
      execute: async (input) => await runWatermarkBatch(deps, input),
    }),

    defineTool({
      name: 'lumafoil_watermark_pdf',
      title: 'Watermark Local PDF On-Device',
      description:
        'Apply a workspace watermark preset to every page of a local PDF inside --allowed-dir completely on-device.',
      inputSchema: z
        .object({
          inputPath: nonEmptyIdSchema,
          outputPath: nonEmptyIdSchema.optional(),
          presetId: nonEmptyIdSchema,
          allowOverwrite: z.boolean().optional(),
        })
        .strict(),
      annotations: LOCAL_PROCESSING,
      execute: async (input) => await runWatermarkPdf(deps, input),
    }),

    defineTool({
      name: 'lumafoil_list_photos',
      title: 'List Saved Watermarked Photos',
      description: 'Search and paginate saved watermarked outputs in the workspace gallery.',
      inputSchema: z
        .object({
          cursor: z.string().optional(),
          query: z.string().optional(),
          folderId: z.string().optional(),
        })
        .strict(),
      annotations: READ_ONLY,
      execute: async (input) => await runtime.client.listPhotos(input),
    }),

    defineTool({
      name: 'lumafoil_delete_photos',
      title: 'Delete Saved Gallery Photos',
      description: 'Permanently delete saved watermarked outputs from the workspace gallery.',
      inputSchema: z
        .object({
          ids: photoDeleteIdsSchema,
        })
        .strict(),
      annotations: DESTRUCTIVE_REMOTE,
      execute: async (input) => await runtime.client.deletePhotos(input.ids),
    }),

    defineTool({
      name: 'lumafoil_list_shares',
      title: 'List Client Share Links',
      description: 'List active client share links and their expiration metadata.',
      inputSchema: z.object({}).strict(),
      annotations: READ_ONLY,
      execute: async () => await runtime.client.listShares(),
    }),

    defineTool({
      name: 'lumafoil_create_share',
      title: 'Create Client Share Link',
      description:
        'Create an expiring share link (1, 7, or 30 days) for saved watermarked gallery photos.',
      inputSchema: z
        .object({
          title: z.string().trim().min(1).max(MAX_SHARE_TITLE),
          photoIds: sharePhotoIdsSchema,
          expiresInDays: shareExpirySchema.optional(),
        })
        .strict(),
      annotations: CREATE_REMOTE,
      execute: async (input) => await runtime.client.createShare(input),
    }),

    defineTool({
      name: 'lumafoil_revoke_share',
      title: 'Revoke Client Share Link',
      description: 'Immediately revoke a client share link so it can no longer be viewed.',
      inputSchema: z.object({ shareId: nonEmptyIdSchema }).strict(),
      annotations: DESTRUCTIVE_REMOTE,
      execute: async (input) => {
        await runtime.client.revokeShare(input.shareId)
        return { revoked: true, shareId: input.shareId }
      },
    }),

    defineTool({
      name: 'lumafoil_list_audit_log',
      title: 'List Workspace Audit Log',
      description:
        'Query the Team workspace audit log by action prefix and date range (Team owner/admin only).',
      inputSchema: z
        .object({
          cursor: z.string().optional(),
          action: z.string().optional(),
          from: z.string().optional(),
          before: z.string().optional(),
        })
        .strict(),
      annotations: READ_ONLY,
      execute: async (input) => await runtime.client.listAuditLog(input),
    }),
  ]
}

async function fetchResourcePayload(client: LumafoilApiClient, uri: string): Promise<unknown> {
  switch (uri) {
    case 'lumafoil://workspace': {
      return await client.getWorkspace()
    }
    case 'lumafoil://presets': {
      return await client.listPresets()
    }
    case 'lumafoil://folders/photo': {
      return await client.listFolders('photo')
    }
    case 'lumafoil://folders/preset': {
      return await client.listFolders('preset')
    }
    case 'lumafoil://shares': {
      return await client.listShares()
    }
    default: {
      if (uri.startsWith('lumafoil://presets/')) {
        const id = decodeURIComponent(uri.slice('lumafoil://presets/'.length))
        if (id.length === 0) throw new Error(`Invalid resource URI: ${uri}`)
        return await client.getPreset(id)
      }
      throw new Error(`Unknown Lumafoil MCP resource: ${uri}`)
    }
  }
}

/** Resolves any of the six documented `lumafoil://` MCP resource URIs. */
export async function readLumafoilResource(
  client: LumafoilApiClient,
  uri: string,
): Promise<McpResourceResult> {
  const payload = await fetchResourcePayload(client, uri)
  return {
    uri,
    mimeType: 'application/json',
    text: JSON.stringify(payload, null, 2),
  }
}

/** Static list of MCP prompts exposed by `@lumafoil/mcp`. */
export const LUMAFOIL_MCP_PROMPTS: readonly McpPromptDefinition[] = [
  {
    name: 'deliver-client-proofs',
    description:
      'Watermark a local folder with a chosen (or locked brand) preset on-device, save outputs to a workspace folder, and generate an expiring client share link.',
    arguments: [
      {
        name: 'inputDir',
        description: 'Local directory containing client photos (must be inside --allowed-dir).',
        required: true,
      },
      {
        name: 'clientName',
        description: 'Client or shoot name used for the gallery folder and share title.',
        required: true,
      },
      {
        name: 'presetName',
        description: 'Optional preferred watermark preset name (defaults to locked brand preset).',
        required: false,
      },
    ],
    build: (args) => {
      const dir = args['inputDir'] ?? '<inputDir>'
      const client = args['clientName'] ?? 'Client Proofs'
      const presetHint =
        args['presetName'] === undefined
          ? 'Prefer any locked brand preset if available.'
          : `Use the preset named "${args['presetName']}".`
      return [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Deliver watermarked client proofs for "${client}" from local folder "${dir}".`,
              `1. Call lumafoil_list_presets to locate the right preset. ${presetHint}`,
              `2. Call lumafoil_create_folder (kind: "photo", name: "${client}") so outputs stay organized.`,
              `3. Call lumafoil_watermark_batch on "${dir}" with saveToGallery: true, the new folderId, and createShareTitle: "${client} Proofs" (7-day expiry).`,
              '4. Verify originals stayed on-device and return the final share link and summary.',
            ].join('\n'),
          },
        },
      ]
    },
  },
  {
    name: 'audit-brand-presets',
    description:
      'Inspect workspace presets, report which ones are locked vs editable, and check remaining workspace capacity.',
    arguments: [],
    build: () => [
      {
        role: 'user',
        content: {
          type: 'text',
          text: [
            'Audit our Lumafoil workspace presets and capacity:',
            '1. Call lumafoil_workspace_info and lumafoil_list_presets.',
            '2. Summarize total presets vs plan capacity, storage usage, and active plan.',
            '3. Group presets into locked brand presets vs editable presets, highlighting any naming or placement inconsistencies.',
          ].join('\n'),
        },
      },
    ],
  },
]
