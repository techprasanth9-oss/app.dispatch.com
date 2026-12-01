import { api, getWorkspaceId } from './api'
import type { EmailDocument } from '../components/email-builder/document'

// Saved sections are workspace "blocks" in the `section` category whose
// editorData is a one-section builder document.

export interface SavedSection {
  _id: string
  name: string
  scope: 'global' | 'workspace'
  editorData: EmailDocument
  createdAt: string
}

function wsPath(suffix: string): string {
  const wsId = getWorkspaceId()
  if (!wsId) throw new Error('No workspace selected')
  return `/workspaces/${wsId}/blocks${suffix}`
}

export async function listSavedSections(): Promise<SavedSection[]> {
  const res = await api.get<{ success: boolean; data: { global: SavedSection[]; workspace: SavedSection[] } }>(
    wsPath('?category=section'),
  )
  return [...res.data.workspace, ...res.data.global]
}

export async function saveSection(name: string, editorData: EmailDocument): Promise<SavedSection> {
  const res = await api.post<{ success: boolean; data: SavedSection }>(wsPath(''), {
    name,
    category: 'section',
    editorData,
  })
  return res.data
}

export function deleteSavedSection(id: string) {
  return api.delete<{ success: boolean }>(wsPath(`/${id}`))
}
