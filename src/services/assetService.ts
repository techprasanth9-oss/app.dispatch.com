import { api, getWorkspaceId } from './api'

export interface Asset {
  _id: string
  url: string
  originalName: string
  sizeBytes: number
  mimeType: string
  createdAt: string
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
export const UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

function wsPath(suffix: string): string {
  const wsId = getWorkspaceId()
  if (!wsId) throw new Error('No workspace selected')
  return `/workspaces/${wsId}/assets${suffix}`
}

/** Client-side pre-check so users get instant feedback; the server re-validates. */
export function validateImageFile(file: Blob): string | null {
  if (!UPLOAD_TYPES.includes(file.type)) return 'Use a PNG, JPG, GIF or WebP image.'
  if (file.size > MAX_UPLOAD_BYTES) return 'Images must be under 5MB. Compress it first (e.g. squoosh.app).'
  return null
}

export async function uploadImage(file: Blob, name = 'image'): Promise<Asset> {
  const form = new FormData()
  form.append('file', file, file instanceof File ? file.name : name)
  const res = await api.post<{ success: boolean; data: Asset }>(wsPath('/upload'), form)
  return res.data
}

export async function listImages(page = 1, limit = 48): Promise<Asset[]> {
  const res = await api.get<{ success: boolean; data: Asset[] }>(wsPath(`?page=${page}&limit=${limit}`))
  return res.data
}

export function deleteImage(id: string) {
  return api.delete<{ success: boolean }>(wsPath(`/${id}`))
}

/** Turn an embedded data: URL back into a file so it can be uploaded. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}
