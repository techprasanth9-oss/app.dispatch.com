import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Users,
  Plus,
  Upload,
  Search,
  X,
  MoreHorizontal,
  Pencil,
  Trash2,
  ListPlus,
  FileText,
  RefreshCw,
  Loader2,
  Inbox,
} from 'lucide-react'
import AppHeader from '../ui/AppHeader'
import { useAuth } from '../../store/authContext'
import {
  listContacts,
  listLists,
  createList,
  updateList,
  deleteList,
  deleteContacts,
  updateContact,
  CONTACT_STATUSES,
  type Contact,
  type ContactList,
  type ContactStatus,
  type ListMeta,
} from '../../services/audienceService'
import { formatDate } from '../../lib/datetime'
import ContactPanel from './ContactPanel'
import ImportWizard from './ImportWizard'
import ListPicker from './ListPicker'
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Loading,
  Modal,
  Pagination,
  errMsg,
  ghostBtn,
  inputClass,
  labelClass,
  primaryBtn,
  secondaryBtn,
  useToast,
} from '../common/ui'

const PAGE_SIZE = 50

export const STATUS_TONE: Record<ContactStatus, 'success' | 'neutral' | 'warning' | 'error'> = {
  subscribed: 'success',
  unsubscribed: 'neutral',
  pending: 'warning',
  bounced: 'error',
  complained: 'error',
}

type ListDialog = { mode: 'create' } | { mode: 'rename'; list: ContactList } | null

export default function ContactsPage() {
  const { workspace } = useAuth()
  const isAdmin = workspace?.role === 'owner' || workspace?.role === 'admin'
  const toast = useToast()

  // Lists
  const [lists, setLists] = useState<ContactList[]>([])
  const [listsLoading, setListsLoading] = useState(true)
  const [listId, setListId] = useState<string>('')
  const [listDialog, setListDialog] = useState<ListDialog>(null)
  const [deleteListTarget, setDeleteListTarget] = useState<ContactList | null>(null)
  const [listMenu, setListMenu] = useState<string | null>(null)

  // Contacts
  const [contacts, setContacts] = useState<Contact[]>([])
  const [meta, setMeta] = useState<ListMeta>({ total: 0, page: 1, limit: PAGE_SIZE, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ContactStatus | ''>('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [allCount, setAllCount] = useState<number | null>(null)

  // Overlays
  const [panel, setPanel] = useState<{ contact: Contact | null } | null>(null)
  const [importing, setImporting] = useState(false)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const [addToListOpen, setAddToListOpen] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)

  const loadLists = useCallback(async () => {
    try {
      setLists(await listLists())
    } catch (err) {
      toast.show(errMsg(err, 'Could not load lists'), 'error')
    } finally {
      setListsLoading(false)
    }
  }, [toast.show])

  const loadContacts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await listContacts({ page, limit: PAGE_SIZE, search: search || undefined, status: status || undefined, listId: listId || undefined })
      setContacts(r.contacts)
      setMeta(r.meta)
      if (!listId && !search && !status) setAllCount(r.meta.total)
    } catch (err) {
      setError(errMsg(err, 'Could not load contacts'))
    } finally {
      setLoading(false)
    }
  }, [page, search, status, listId])

  useEffect(() => {
    if (workspace) loadLists()
  }, [workspace?._id, loadLists])

  useEffect(() => {
    if (workspace) loadContacts()
  }, [workspace?._id, loadContacts])

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  // Clear selection whenever the visible set changes
  useEffect(() => setSelected(new Set()), [page, search, status, listId])

  const listName = useMemo(() => new Map(lists.map((l) => [l._id, l.name])), [lists])
  const activeList = lists.find((l) => l._id === listId) ?? null
  const filtered = !!(search || status)
  const allOnPage = contacts.length > 0 && contacts.every((c) => selected.has(c._id))

  function refreshAll() {
    loadContacts()
    loadLists()
  }

  async function handleBulkDelete() {
    setBulkBusy(true)
    try {
      const n = await deleteContacts([...selected])
      toast.show(`Deleted ${n} contact${n === 1 ? '' : 's'}`)
      setConfirmBulkDelete(false)
      setSelected(new Set())
      refreshAll()
    } catch (err) {
      toast.show(errMsg(err, 'Delete failed'), 'error')
    } finally {
      setBulkBusy(false)
    }
  }

  async function handleAddToLists(ids: string[]) {
    if (!ids.length) return
    setBulkBusy(true)
    const targets = contacts.filter((c) => selected.has(c._id))
    let failed = 0
    let firstError: unknown = null
    // No bulk endpoint: patch each selected contact (max one page), a few at a time.
    for (let i = 0; i < targets.length; i += 8) {
      const res = await Promise.allSettled(
        targets.slice(i, i + 8).map((c) => updateContact(c._id, { listIds: Array.from(new Set([...c.listIds, ...ids])) })),
      )
      for (const r of res) {
        if (r.status === 'rejected') {
          failed++
          firstError ??= r.reason
        }
      }
    }
    if (failed === targets.length) {
      setBulkBusy(false)
      toast.show(errMsg(firstError, 'Could not update contacts'), 'error')
      return
    }
    setBulkBusy(false)
    setAddToListOpen(false)
    setSelected(new Set())
    toast.show(failed ? `Updated ${targets.length - failed}, ${failed} failed` : `Added ${targets.length} contact${targets.length === 1 ? '' : 's'} to ${ids.length === 1 ? 'list' : 'lists'}`, failed ? 'error' : 'success')
    refreshAll()
  }

  async function handleDeleteList(l: ContactList) {
    setBulkBusy(true)
    try {
      await deleteList(l._id)
      toast.show(`Deleted list “${l.name}” — its contacts were kept`)
      setDeleteListTarget(null)
      if (listId === l._id) setListId('')
      refreshAll()
    } catch (err) {
      toast.show(errMsg(err, 'Could not delete list'), 'error')
    } finally {
      setBulkBusy(false)
    }
  }


  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <AppHeader />
      {toast.node}

      <div className="flex-1 flex">
        {/* ── Lists sidebar ─────────────────────────────── */}
        <aside className="w-64 flex-shrink-0 border-r border-line bg-paper/60 px-4 py-8 hidden md:flex flex-col">
          <div className="flex items-center justify-between px-2.5 mb-2">
            <p className="text-[10.5px] font-semibold text-ink-subtle uppercase tracking-[0.14em]">Lists</p>
            <button onClick={() => setListDialog({ mode: 'create' })} className="w-6 h-6 rounded flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken" aria-label="New list" title="New list">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <nav className="flex flex-col gap-0.5">
            <SidebarItem active={!listId} onClick={() => { setListId(''); setPage(1) }} label="All contacts" count={allCount} icon={Users} />
            {listsLoading ? (
              <div className="px-2.5 py-2 text-[12px] text-ink-subtle flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</div>
            ) : (
              lists.map((l) => (
                <div key={l._id} className="relative group">
                  <SidebarItem active={listId === l._id} onClick={() => { setListId(l._id); setPage(1) }} label={l.name} count={l.subscribedCount} title={`${l.subscribedCount} subscribed of ${l.contactCount}`} />
                  <button
                    onClick={() => setListMenu(listMenu === l._id ? null : l._id)}
                    className="absolute right-1 top-1.5 w-6 h-6 rounded flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken opacity-0 group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Actions for ${l.name}`}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {listMenu === l._id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setListMenu(null)} />
                      <div className="absolute right-0 top-9 z-20 w-44 bg-surface border border-line rounded-md shadow-lg py-1 text-[13px]">
                        <button className="w-full flex items-center gap-2 px-3 py-1.5 text-ink hover:bg-surface-sunken/60" onClick={() => { setListMenu(null); setListDialog({ mode: 'rename', list: l }) }}>
                          <Pencil className="w-3.5 h-3.5" /> Rename
                        </button>
                        <button
                          className="w-full flex items-center gap-2 px-3 py-1.5 text-error hover:bg-error/5 disabled:opacity-50 disabled:cursor-not-allowed"
                          disabled={!isAdmin}
                          title={isAdmin ? undefined : 'Only admins can delete lists'}
                          onClick={() => { setListMenu(null); setDeleteListTarget(l) }}
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete list
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
            {!listsLoading && lists.length === 0 && <p className="px-2.5 py-2 text-[12px] text-ink-subtle">No lists yet. Lists group contacts for campaigns.</p>}
          </nav>
          <div className="mt-auto pt-4 border-t border-line">
            <Link to="/settings/forms" className="flex items-center gap-2 px-2.5 h-9 rounded-md text-[12.5px] font-medium text-ink-muted hover:text-ink hover:bg-surface-sunken/50">
              <FileText className="w-3.5 h-3.5" strokeWidth={1.75} /> Signup forms
            </Link>
          </div>
        </aside>

        {/* ── Main ─────────────────────────────────────── */}
        <main className="flex-1 min-w-0 px-6 lg:px-10 py-8 lg:py-12">
          <div className="max-w-[1200px] mx-auto">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 mb-7">
              <div>
                <p className="text-[11.5px] text-ink-muted uppercase tracking-[0.16em] mb-2">Audience</p>
                <h1 className="font-serif text-[32px] lg:text-[38px] font-semibold text-ink tracking-tight leading-[1.05]">{activeList ? activeList.name : 'Contacts'}</h1>
                {activeList?.description && <p className="text-[13.5px] text-ink-muted mt-1.5">{activeList.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                <button className={secondaryBtn} onClick={() => setImporting(true)}><Upload className="w-3.5 h-3.5" /> Import</button>
                <button className={primaryBtn} onClick={() => setPanel({ contact: null })}><Plus className="w-3.5 h-3.5" strokeWidth={2.25} /> Add contact</button>
              </div>
            </div>

            {/* Mobile list picker */}
            <div className="md:hidden mb-4">
              <select aria-label="List" className={inputClass} value={listId} onChange={(e) => { setListId(e.target.value); setPage(1) }}>
                <option value="">All contacts</option>
                {lists.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}
              </select>
            </div>

            {/* Filters / bulk bar */}
            {selected.size > 0 ? (
              <div className="flex items-center gap-2 mb-4 h-10 px-3 rounded-md bg-accent-soft/50 border border-accent/25">
                <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
                <button className={`${ghostBtn} h-8`} onClick={() => setAddToListOpen(true)} disabled={bulkBusy}><ListPlus className="w-3.5 h-3.5" /> Add to list</button>
                <button className={`${ghostBtn} h-8 hover:text-error`} onClick={() => setConfirmBulkDelete(true)} disabled={bulkBusy}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                <button className="ml-auto text-[12px] text-ink-muted hover:text-ink" onClick={() => setSelected(new Set())}>Clear</button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" strokeWidth={1.75} />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search email or name…" aria-label="Search contacts" className={`${inputClass} pl-9 pr-9`} />
                  {query && (
                    <button onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-surface-sunken flex items-center justify-center text-ink-muted" aria-label="Clear search"><X className="w-3 h-3" /></button>
                  )}
                </div>
                <select aria-label="Status" className={`${inputClass} sm:w-44`} value={status} onChange={(e) => { setStatus(e.target.value as ContactStatus | ''); setPage(1) }}>
                  <option value="">All statuses</option>
                  {CONTACT_STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                </select>
                <button onClick={refreshAll} className={`${secondaryBtn} w-10 px-0`} title="Refresh" aria-label="Refresh">
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                </button>
              </div>
            )}

            {error && <ErrorBanner message={error} onRetry={loadContacts} />}

            {loading && contacts.length === 0 ? (
              <Loading label="Loading contacts…" />
            ) : !error && contacts.length === 0 ? (
              filtered ? (
                <EmptyState icon={Search} title="No matching contacts">Try a different search or status filter.</EmptyState>
              ) : activeList ? (
                <EmptyState
                  icon={Inbox}
                  title="This list is empty"
                  actions={<>
                    <button className={secondaryBtn} onClick={() => setImporting(true)}><Upload className="w-3.5 h-3.5" /> Import into this list</button>
                    <button className={primaryBtn} onClick={() => setPanel({ contact: null })}><Plus className="w-3.5 h-3.5" /> Add contact</button>
                  </>}
                >
                  Add contacts here, select contacts under All contacts and use “Add to list”, or attach this list to a signup form.
                </EmptyState>
              ) : (
                <EmptyState
                  icon={Users}
                  title="Build your audience"
                  actions={<>
                    <button className={primaryBtn} onClick={() => setImporting(true)}><Upload className="w-3.5 h-3.5" /> Import a CSV</button>
                    <button className={secondaryBtn} onClick={() => setPanel({ contact: null })}><Plus className="w-3.5 h-3.5" /> Add contact</button>
                    <Link to="/settings/forms" className={secondaryBtn}><FileText className="w-3.5 h-3.5" /> Create a signup form</Link>
                  </>}
                >
                  Import an existing list, add people one by one, or collect subscribers with a hosted signup form. Developers can also add contacts with an{' '}
                  <Link to="/settings/api-keys" className="text-accent hover:underline">API key</Link>.
                </EmptyState>
              )
            ) : contacts.length > 0 ? (
              <>
                <div className="bg-surface border border-line rounded-lg overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead className="text-left text-[11.5px] uppercase tracking-wide text-ink-subtle border-b border-line">
                      <tr>
                        <th className="w-10 pl-4 py-2.5">
                          <input
                            type="checkbox"
                            aria-label="Select all on this page"
                            className="accent-[rgb(var(--color-accent))]"
                            checked={allOnPage}
                            onChange={() => setSelected(allOnPage ? new Set() : new Set(contacts.map((c) => c._id)))}
                          />
                        </th>
                        <th className="px-3 py-2.5 font-medium">Email</th>
                        <th className="px-3 py-2.5 font-medium">Name</th>
                        <th className="px-3 py-2.5 font-medium">Status</th>
                        <th className="px-3 py-2.5 font-medium hidden lg:table-cell">Lists</th>
                        <th className="px-3 py-2.5 font-medium hidden md:table-cell">Added</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y divide-line ${loading ? 'opacity-60' : ''}`}>
                      {contacts.map((c) => (
                        <tr key={c._id} className="hover:bg-surface-sunken/30 cursor-pointer" onClick={() => setPanel({ contact: c })}>
                          <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Select ${c.email}`}
                              className="accent-[rgb(var(--color-accent))]"
                              checked={selected.has(c._id)}
                              onChange={() => {
                                const next = new Set(selected)
                                if (next.has(c._id)) next.delete(c._id)
                                else next.add(c._id)
                                setSelected(next)
                              }}
                            />
                          </td>
                          <td className="px-3 py-2.5 font-medium text-ink max-w-[280px] truncate">{c.email}</td>
                          <td className="px-3 py-2.5 text-ink-muted max-w-[200px] truncate">{[c.firstName, c.lastName].filter(Boolean).join(' ') || '—'}</td>
                          <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge></td>
                          <td className="px-3 py-2.5 text-ink-muted hidden lg:table-cell max-w-[240px] truncate">
                            {c.listIds.map((id) => listName.get(id)).filter(Boolean).join(', ') || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-ink-muted hidden md:table-cell whitespace-nowrap">{formatDate(c.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={meta.page} pages={meta.pages} total={meta.total} onChange={setPage} noun={meta.total === 1 ? 'contact' : 'contacts'} />
              </>
            ) : null}
          </div>
        </main>
      </div>

      {panel && (
        <ContactPanel
          contact={panel.contact}
          lists={lists}
          defaultListId={listId || undefined}
          onClose={() => setPanel(null)}
          onSaved={(c, created) => {
            setPanel(null)
            toast.show(created ? `Added ${c.email}` : 'Contact saved')
            refreshAll()
          }}
        />
      )}

      {importing && <ImportWizard lists={lists} defaultListId={listId || undefined} onClose={() => setImporting(false)} onFinished={refreshAll} />}

      {listDialog && (
        <ListEditor
          dialog={listDialog}
          onClose={() => setListDialog(null)}
          onSaved={(l, created) => {
            setListDialog(null)
            toast.show(created ? `Created list “${l.name}”` : 'List renamed')
            loadLists()
            if (created) { setListId(l._id); setPage(1) }
          }}
        />
      )}

      {deleteListTarget && (
        <ConfirmDialog
          title="Delete list?"
          busy={bulkBusy}
          message={<>Delete “{deleteListTarget.name}”? The {deleteListTarget.contactCount.toLocaleString()} contact{deleteListTarget.contactCount === 1 ? '' : 's'} in it stay in your audience; only the list is removed.</>}
          onConfirm={() => handleDeleteList(deleteListTarget)}
          onCancel={() => setDeleteListTarget(null)}
        />
      )}

      {confirmBulkDelete && (
        <ConfirmDialog
          title="Delete contacts?"
          busy={bulkBusy}
          message={<>Permanently delete {selected.size} contact{selected.size === 1 ? '' : 's'}? This removes them from every list. To stop emailing someone but keep the record, set their status to unsubscribed instead.</>}
          onConfirm={handleBulkDelete}
          onCancel={() => setConfirmBulkDelete(false)}
        />
      )}

      {addToListOpen && <AddToListDialog lists={lists} count={selected.size} busy={bulkBusy} onClose={() => setAddToListOpen(false)} onConfirm={handleAddToLists} />}
    </div>
  )
}

function SidebarItem({ active, onClick, label, count, icon: Icon, title }: { active: boolean; onClick: () => void; label: string; count?: number | null; icon?: typeof Users; title?: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={[
        'w-full flex items-center gap-2.5 pl-2.5 pr-8 h-9 rounded-md text-[13px] font-medium transition-colors text-left',
        active ? 'bg-surface text-ink border border-line shadow-[0_1px_2px_rgba(20,20,20,0.03)]' : 'text-ink-muted hover:text-ink hover:bg-surface-sunken/50 border border-transparent',
      ].join(' ')}
    >
      {Icon ? <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} /> : <span className="w-1.5 h-1.5 rounded-full bg-line-strong flex-shrink-0 mx-[5px]" />}
      <span className="flex-1 truncate">{label}</span>
      {count != null && <span className="text-[11px] text-ink-subtle tabular-nums">{count.toLocaleString()}</span>}
    </button>
  )
}

function ListEditor({ dialog, onClose, onSaved }: { dialog: NonNullable<ListDialog>; onClose: () => void; onSaved: (l: ContactList, created: boolean) => void }) {
  const existing = dialog.mode === 'rename' ? dialog.list : null
  const [name, setName] = useState(existing?.name ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!name.trim()) return setError('Give the list a name.')
    setBusy(true)
    setError(null)
    try {
      const body = { name: name.trim(), description: description.trim() || null }
      const l = existing ? await updateList(existing._id, body) : await createList(body)
      onSaved(l, !existing)
    } catch (err) {
      setError(errMsg(err, 'Could not save list'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={existing ? 'Rename list' : 'New list'}
      onClose={onClose}
      width="max-w-md"
      footer={<>
        <button className={ghostBtn} onClick={onClose}>Cancel</button>
        <button className={primaryBtn} disabled={busy} onClick={save}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{existing ? 'Save' : 'Create list'}</button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-4">
        <div>
          <label className={labelClass} htmlFor="list-name">Name</label>
          <input id="list-name" autoFocus className={inputClass} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Newsletter" />
        </div>
        <div>
          <label className={labelClass} htmlFor="list-desc">Description <span className="text-ink-subtle font-normal">(optional)</span></label>
          <input id="list-desc" className={inputClass} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {error && <p className="text-[12.5px] text-error">{error}</p>}
      </form>
    </Modal>
  )
}

function AddToListDialog({ lists, count, busy, onClose, onConfirm }: { lists: ContactList[]; count: number; busy: boolean; onClose: () => void; onConfirm: (ids: string[]) => void }) {
  const [ids, setIds] = useState<string[]>([])
  return (
    <Modal
      title="Add to list"
      subtitle={`${count} selected contact${count === 1 ? '' : 's'}`}
      onClose={onClose}
      width="max-w-md"
      footer={<>
        <button className={ghostBtn} onClick={onClose}>Cancel</button>
        <button className={primaryBtn} disabled={busy || !ids.length} onClick={() => onConfirm(ids)}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Add</button>
      </>}
    >
      <ListPicker lists={lists} value={ids} onChange={setIds} emptyHint="Create a list first using + in the sidebar." />
    </Modal>
  )
}
