import { api, getWorkspaceId, BASE_URL } from './api'

// ── Types ─────────────────────────────────────────────────────────────────────

export const CONTACT_STATUSES = ['subscribed', 'unsubscribed', 'pending', 'bounced', 'complained'] as const
export type ContactStatus = (typeof CONTACT_STATUSES)[number]
export type ContactSource = 'manual' | 'import' | 'api' | 'form'

export interface Contact {
  _id: string
  email: string
  firstName: string | null
  lastName: string | null
  fields: Record<string, string>
  listIds: string[]
  status: ContactStatus
  source: ContactSource
  subscribedAt: string | null
  unsubscribedAt: string | null
  createdAt: string
}

export interface ContactList {
  _id: string
  name: string
  description: string | null
  contactCount: number
  subscribedCount: number
}

export interface ApiKey {
  _id: string
  name: string
  prefix: string
  lastUsedAt: string | null
  createdAt: string
}

export interface CreatedApiKey extends Omit<ApiKey, 'lastUsedAt'> {
  key: string
}

export interface SignupForm {
  _id: string
  publicId: string
  name: string
  listIds: string[]
  doubleOptIn: boolean
  collectName: boolean
  title: string
  description: string | null
  buttonText: string
  successMessage: string
  redirectUrl: string | null
  submissions: number
  createdAt: string
}

export interface ListMeta {
  total: number
  page: number
  limit: number
  pages: number
}

interface Envelope<T> {
  success: boolean
  message?: string
  data: T
  meta?: ListMeta
}

export interface ContactInput {
  email: string
  firstName?: string | null
  lastName?: string | null
  fields?: Record<string, string>
  listIds?: string[]
  status?: ContactStatus
}

export interface ImportRow {
  email: string
  firstName?: string
  lastName?: string
  fields?: Record<string, string>
}

export interface ImportResult {
  created: number
  updated: number
  skipped: number
  invalid: string[]
}

export type FormInput = Partial<
  Pick<
    SignupForm,
    | 'name'
    | 'listIds'
    | 'doubleOptIn'
    | 'collectName'
    | 'title'
    | 'description'
    | 'buttonText'
    | 'successMessage'
    | 'redirectUrl'
  >
>

// ── Helpers ───────────────────────────────────────────────────────────────────

function wsPath(suffix: string): string {
  const wsId = getWorkspaceId()
  if (!wsId) throw new Error('No workspace selected')
  return `/workspaces/${wsId}/audience${suffix}`
}

function qs(params: Record<string, unknown>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

/** API origin (BASE_URL without the trailing /api/v1) — hosts public form pages. */
export const PUBLIC_BASE = BASE_URL.replace(/\/api\/v1\/?$/, '')

export function formUrl(publicId: string): string {
  return `${PUBLIC_BASE}/p/f/${publicId}`
}

export function formEmbedCode(form: Pick<SignupForm, 'publicId' | 'collectName' | 'buttonText'>): string {
  const lines = [
    `<form action="${formUrl(form.publicId)}" method="post">`,
    `  <input type="email" name="email" placeholder="you@example.com" required>`,
  ]
  if (form.collectName) lines.push(`  <input type="text" name="first_name" placeholder="First name">`)
  lines.push(
    `  <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-5000px">`,
    `  <button type="submit">${escapeHtml(form.buttonText || 'Subscribe')}</button>`,
    `</form>`,
  )
  return lines.join('\n')
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

// ── Contacts ─────────────────────────────────────────────────────────────────

export async function listContacts(params: {
  page?: number
  limit?: number
  search?: string
  status?: ContactStatus
  listId?: string
}): Promise<{ contacts: Contact[]; meta: ListMeta }> {
  const res = await api.get<Envelope<Contact[]>>(wsPath(`/contacts${qs(params)}`))
  return {
    contacts: res.data,
    meta: res.meta ?? { total: res.data.length, page: 1, limit: res.data.length, pages: 1 },
  }
}

export async function getContact(id: string): Promise<Contact> {
  return (await api.get<Envelope<Contact>>(wsPath(`/contacts/${id}`))).data
}

export async function createContact(input: ContactInput): Promise<Contact> {
  return (await api.post<Envelope<Contact>>(wsPath('/contacts'), input)).data
}

export async function updateContact(id: string, input: Partial<ContactInput>): Promise<Contact> {
  return (await api.patch<Envelope<Contact>>(wsPath(`/contacts/${id}`), input)).data
}

export async function deleteContacts(ids: string[]): Promise<number> {
  return (await api.post<Envelope<{ deleted: number }>>(wsPath('/contacts/delete'), { ids })).data.deleted
}

export async function importContacts(body: {
  rows: ImportRow[]
  listIds?: string[]
  status?: 'subscribed' | 'unsubscribed'
  updateExisting?: boolean
}): Promise<ImportResult> {
  return (await api.post<Envelope<ImportResult>>(wsPath('/contacts/import'), body)).data
}

// ── Lists ────────────────────────────────────────────────────────────────────

export async function listLists(): Promise<ContactList[]> {
  return (await api.get<Envelope<ContactList[]>>(wsPath('/lists'))).data
}

export async function createList(input: { name: string; description?: string | null }): Promise<ContactList> {
  return (await api.post<Envelope<ContactList>>(wsPath('/lists'), input)).data
}

export async function updateList(id: string, input: { name?: string; description?: string | null }): Promise<ContactList> {
  return (await api.patch<Envelope<ContactList>>(wsPath(`/lists/${id}`), input)).data
}

export async function deleteList(id: string): Promise<void> {
  await api.delete(wsPath(`/lists/${id}`))
}

// ── API keys ─────────────────────────────────────────────────────────────────

export async function listApiKeys(): Promise<ApiKey[]> {
  return (await api.get<Envelope<ApiKey[]>>(wsPath('/api-keys'))).data
}

export async function createApiKey(name: string): Promise<CreatedApiKey> {
  return (await api.post<Envelope<CreatedApiKey>>(wsPath('/api-keys'), { name })).data
}

export async function deleteApiKey(id: string): Promise<void> {
  await api.delete(wsPath(`/api-keys/${id}`))
}

// ── Signup forms ─────────────────────────────────────────────────────────────

export async function listForms(): Promise<SignupForm[]> {
  return (await api.get<Envelope<SignupForm[]>>(wsPath('/forms'))).data
}

export async function createForm(input: FormInput & { name: string }): Promise<SignupForm> {
  return (await api.post<Envelope<SignupForm>>(wsPath('/forms'), input)).data
}

export async function updateForm(id: string, input: FormInput): Promise<SignupForm> {
  return (await api.patch<Envelope<SignupForm>>(wsPath(`/forms/${id}`), input)).data
}

export async function deleteForm(id: string): Promise<void> {
  await api.delete(wsPath(`/forms/${id}`))
}
