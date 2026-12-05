/** Cloud storage providers (M16), loaded with the cloud features only. */
/**
 * Cloud import pickers (M16). Each provider loads its vendor SDK from these
 * exact origins on demand and is offered only when its keys (see
 * src/worker/env.ts, surfaced through GET /api/config) are configured. The
 * origins are also the CSP allowances in public/_headers, so the two must move
 * together. Google requests the narrow per-file `drive.file` scope (which also
 * covers writing back the files the app creates) and reads/writes through the
 * Drive media and upload endpoints. All providers use durable confidential
 * server grants; Dropbox uses its content API and OneDrive uses Microsoft Graph
 * with `Files.ReadWrite`. Access and refresh credentials are encrypted at rest.
 */
export const GOOGLE_API_SCRIPT_URL = 'https://apis.google.com/js/api.js'
export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
export const GOOGLE_DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files'
/** Multipart upload endpoint for creating a Drive file (M16 save-to-cloud). */
export const GOOGLE_DRIVE_UPLOAD_ENDPOINT = 'https://www.googleapis.com/upload/drive/v3/files'
/** Space-separated Dropbox scopes for the save flow (write, plus read for parity). */
export const DROPBOX_WRITE_SCOPES =
  'files.content.write files.content.read files.metadata.read sharing.read sharing.write'
/** `Files.ReadWrite` covers both the OneDrive browse (read) and save (write) flows. */
export const MICROSOFT_GRAPH_SCOPE = 'Files.ReadWrite'
export const MICROSOFT_GRAPH_ROOT = 'https://graph.microsoft.com/v1.0'
/** Folder each provider saves watermarked photos into (created if missing). */
export const CLOUD_SAVE_FOLDER = 'Lumafoil'
