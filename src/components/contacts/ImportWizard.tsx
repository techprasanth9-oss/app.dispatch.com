import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileUp, Info, Loader2 } from 'lucide-react'
import {
  autoMapColumns,
  buildImportRows,
  chunk,
  parseCsv,
  slugifyFieldKey,
  FIELD_KEY_RE,
  type ColumnTarget,
} from '../../lib/csv'
import { importContacts, type ContactList, type ImportResult } from '../../services/audienceService'
import ListPicker from './ListPicker'
import { Modal, errMsg, ghostBtn, inputClass, labelClass, primaryBtn, secondaryBtn } from '../common/ui'

const CHUNK = 5000
const MAX_FILE_BYTES = 25 * 1024 * 1024

type Step = 'upload' | 'map' | 'options' | 'importing' | 'done'
type TargetKind = ColumnTarget['kind']

interface Progress {
  done: number
  total: number
}

export default function ImportWizard({
  lists,
  defaultListId,
  onClose,
  onFinished,
}: {
  lists: ContactList[]
  defaultListId?: string
  onClose: () => void
  onFinished: () => void
}) {
  const [step, setStep] = useState<Step>('upload')
  const [fileName, setFileName] = useState('')
  const [grid, setGrid] = useState<string[][]>([])
  const [hasHeader, setHasHeader] = useState(true)
  const [mapping, setMapping] = useState<ColumnTarget[]>([])
  const [listIds, setListIds] = useState<string[]>(defaultListId ? [defaultListId] : [])
  const [status, setStatus] = useState<'subscribed' | 'unsubscribed'>('subscribed')
  const [updateExisting, setUpdateExisting] = useState(true)
  const [progress, setProgress] = useState<Progress>({ done: 0, total: 0 })
  const [result, setResult] = useState<ImportResult | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const width = useMemo(() => grid.reduce((m, r) => Math.max(m, r.length), 0), [grid])
  const headers = useMemo(
    () => Array.from({ length: width }, (_, i) => (hasHeader ? (grid[0]?.[i] ?? '').trim() : '') || `Column ${i + 1}`),
    [grid, hasHeader, width],
  )
  const dataRows = useMemo(() => (hasHeader ? grid.slice(1) : grid), [grid, hasHeader])
  const rows = useMemo(() => (step === 'upload' ? [] : buildImportRows(dataRows, mapping)), [dataRows, mapping, step])

  function loadText(text: string, name: string) {
    setError(null)
    const parsed = parseCsv(text)
    if (parsed.length < 1) return setError('That file looks empty.')
    setGrid(parsed)
    setFileName(name)
    const w = parsed.reduce((m, r) => Math.max(m, r.length), 0)
    const hdrs = Array.from({ length: w }, (_, i) => (parsed[0][i] ?? '').trim() || `Column ${i + 1}`)
    setMapping(autoMapColumns(hdrs, parsed.slice(1, 51)))
    setHasHeader(true)
    setStep('map')
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_FILE_BYTES) return setError('That file is over 25MB. Split it into smaller files.')
    try {
      loadText(await file.text(), file.name)
    } catch {
      setError('Could not read that file.')
    }
  }

  function setTarget(i: number, kind: TargetKind) {
    setMapping((m) =>
      m.map((t, j) => {
        if (j === i) return kind === 'field' ? { kind, key: slugifyFieldKey(headers[i]) } : ({ kind } as ColumnTarget)
        // email / first / last are single-use: unassign the previous holder.
        if ((kind === 'email' || kind === 'firstName' || kind === 'lastName') && t.kind === kind) return { kind: 'ignore' }
        return t
      }),
    )
  }

  const emailCols = mapping.filter((t) => t.kind === 'email').length
  const fieldKeys = mapping.flatMap((t) => (t.kind === 'field' ? [t.key] : []))
  const badKey = fieldKeys.find((k) => !FIELD_KEY_RE.test(k))
  const dupKey = fieldKeys.find((k, i) => fieldKeys.indexOf(k) !== i)
  const mapError =
    emailCols !== 1
      ? 'Choose which column holds the email address.'
      : badKey !== undefined
        ? `“${badKey}” isn’t a valid field key — use letters, numbers and _ (max 40, not starting with a number).`
        : dupKey
          ? `Two columns map to the field “${dupKey}”.`
          : null

  async function runImport() {
    setStep('importing')
    setFailure(null)
    const batches = chunk(rows, CHUNK)
    const total: ImportResult = { created: 0, updated: 0, skipped: 0, invalid: [] }
    setProgress({ done: 0, total: rows.length })
    let done = 0
    for (const batch of batches) {
      try {
        const r = await importContacts({ rows: batch, listIds, status, updateExisting })
        total.created += r.created
        total.updated += r.updated
        total.skipped += r.skipped
        total.invalid.push(...r.invalid)
      } catch (err) {
        setFailure(`${errMsg(err, 'Import failed')} — stopped after ${done.toLocaleString()} of ${rows.length.toLocaleString()} rows.`)
        break
      }
      done += batch.length
      setProgress({ done, total: rows.length })
    }
    setResult(total)
    setStep('done')
    onFinished()
  }

  const preview = dataRows.slice(0, 3)
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0

  const footer =
    step === 'map' ? (
      <>
        <button className={ghostBtn} onClick={() => setStep('upload')}>Back</button>
        <button className={primaryBtn} disabled={!!mapError || rows.length === 0} onClick={() => setStep('options')}>
          Continue
        </button>
      </>
    ) : step === 'options' ? (
      <>
        <button className={ghostBtn} onClick={() => setStep('map')}>Back</button>
        <button className={primaryBtn} onClick={runImport}>
          Import {rows.length.toLocaleString()} contact{rows.length === 1 ? '' : 's'}
        </button>
      </>
    ) : step === 'done' ? (
      <button className={primaryBtn} onClick={onClose}>Done</button>
    ) : undefined

  return (
    <Modal
      title="Import contacts"
      subtitle={fileName ? fileName : 'Upload a CSV exported from a spreadsheet or another email tool.'}
      onClose={step === 'importing' ? () => {} : onClose}
      footer={footer}
      width="max-w-3xl"
    >
      {step === 'upload' && (
        <div>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              onFile(e.dataTransfer.files?.[0])
            }}
            className="rounded-xl border-2 border-dashed border-line bg-surface-sunken/30 p-10 text-center"
          >
            <FileUp className="w-7 h-7 text-ink-muted mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-[14px] text-ink font-medium mb-1">Drop a CSV file here</p>
            <p className="text-[12.5px] text-ink-muted mb-4">The first row should contain column names. Comma, semicolon or tab separated.</p>
            <button className={secondaryBtn} onClick={() => fileRef.current?.click()}>Choose file</button>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          {error && <p className="mt-3 text-[12.5px] text-error">{error}</p>}
        </div>
      )}

      {step === 'map' && (
        <div>
          <label className="flex items-center gap-2 text-[12.5px] text-ink mb-3">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="accent-[rgb(var(--color-accent))]" />
            First row contains column names
          </label>
          <div className="border border-line rounded-md overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="bg-surface-sunken/50 text-left text-ink-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Column</th>
                  <th className="px-3 py-2 font-medium">Sample values</th>
                  <th className="px-3 py-2 font-medium w-[260px]">Import as</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {headers.map((h, i) => {
                  const t = mapping[i] ?? { kind: 'ignore' }
                  return (
                    <tr key={i} className={t.kind === 'ignore' ? 'opacity-60' : ''}>
                      <td className="px-3 py-2 font-medium text-ink align-top">{h}</td>
                      <td className="px-3 py-2 text-ink-muted align-top max-w-[260px]">
                        {preview.map((r, j) => (
                          <div key={j} className="truncate">{r[i] || <span className="text-ink-subtle">—</span>}</div>
                        ))}
                      </td>
                      <td className="px-3 py-2 align-top space-y-1.5">
                        <select
                          aria-label={`Import ${h} as`}
                          className={`${inputClass} h-9`}
                          value={t.kind}
                          onChange={(e) => setTarget(i, e.target.value as TargetKind)}
                        >
                          <option value="email">Email address</option>
                          <option value="firstName">First name</option>
                          <option value="lastName">Last name</option>
                          <option value="field">Custom field</option>
                          <option value="ignore">Don’t import</option>
                        </select>
                        {t.kind === 'field' && (
                          <input
                            aria-label="Custom field key"
                            className={`${inputClass} h-9 font-mono text-[12px] ${FIELD_KEY_RE.test(t.key) ? '' : 'border-error'}`}
                            value={t.key}
                            onChange={(e) => setMapping((m) => m.map((x, j) => (j === i ? { kind: 'field', key: e.target.value } : x)))}
                          />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12.5px] text-ink-muted">
            {rows.length.toLocaleString()} row{rows.length === 1 ? '' : 's'} with an email address
            {dataRows.length !== rows.length && ` (${(dataRows.length - rows.length).toLocaleString()} without one will be skipped)`}.
            Custom fields become merge tags like <code className="font-mono">{'{{company}}'}</code>.
          </p>
          {mapError && <p className="mt-2 text-[12.5px] text-error">{mapError}</p>}
        </div>
      )}

      {step === 'options' && (
        <div className="space-y-5">
          <div>
            <span className={labelClass}>Add to lists</span>
            <ListPicker lists={lists} value={listIds} onChange={setListIds} emptyHint="No lists yet — contacts will be added to All contacts only." />
          </div>
          <div>
            <label className={labelClass} htmlFor="imp-status">Status for new contacts</label>
            <select id="imp-status" className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as 'subscribed' | 'unsubscribed')}>
              <option value="subscribed">Subscribed</option>
              <option value="unsubscribed">Unsubscribed</option>
            </select>
            <p className="text-[11.5px] text-ink-subtle mt-1">Only import people who agreed to receive email from you.</p>
          </div>
          <label className="flex items-start gap-2.5 text-[13px] text-ink">
            <input type="checkbox" className="mt-0.5 accent-[rgb(var(--color-accent))]" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />
            <span>
              Update existing contacts
              <span className="block text-[12px] text-ink-muted">Overwrite names and fields for emails already in this workspace. When off, existing contacts are only added to the chosen lists.</span>
            </span>
          </label>
          <div className="flex items-start gap-2 px-3 py-2.5 rounded-md bg-surface-sunken/50 border border-line">
            <Info className="w-3.5 h-3.5 text-ink-muted mt-0.5 flex-shrink-0" />
            <p className="text-[12px] text-ink-muted leading-relaxed">
              Existing contacts who unsubscribed are never resubscribed by an import. Large files are sent in batches of {CHUNK.toLocaleString()}.
            </p>
          </div>
        </div>
      )}

      {step === 'importing' && (
        <div className="py-6">
          <div className="flex items-center gap-2 text-[13px] text-ink mb-3">
            <Loader2 className="w-4 h-4 animate-spin" />
            Importing {progress.done.toLocaleString()} of {progress.total.toLocaleString()}…
          </div>
          <div className="h-2 rounded-full bg-surface-sunken overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[12px] text-ink-subtle mt-2">Keep this window open until the import finishes.</p>
        </div>
      )}

      {step === 'done' && result && (
        <div>
          <div className={`flex items-center gap-2 mb-4 text-[14px] font-medium ${failure ? 'text-error' : 'text-success'}`}>
            {failure ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            {failure ? 'Import stopped' : 'Import complete'}
          </div>
          {failure && <p className="text-[12.5px] text-error mb-4">{failure}</p>}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {([
              ['Created', result.created],
              ['Updated', result.updated],
              ['Skipped', result.skipped],
              ['Invalid', result.invalid.length],
            ] as const).map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line bg-surface-sunken/30 p-3">
                <p className="text-[11px] uppercase tracking-wide text-ink-subtle">{k}</p>
                <p className="font-serif text-[22px] font-semibold text-ink">{v.toLocaleString()}</p>
              </div>
            ))}
          </div>
          {result.invalid.length > 0 && (
            <div>
              <p className="text-[12.5px] text-ink-muted mb-1.5">Examples of invalid addresses:</p>
              <ul className="text-[12px] font-mono text-ink bg-surface-sunken/40 border border-line rounded-md p-3 space-y-0.5 max-h-40 overflow-y-auto">
                {result.invalid.slice(0, 10).map((e, i) => (
                  <li key={i} className="truncate">{e || '(blank)'}</li>
                ))}
              </ul>
            </div>
          )}
          {result.skipped > 0 && (
            <p className="text-[12px] text-ink-subtle mt-3">Skipped rows had an invalid email or repeated an email already seen in the same batch. “Updated” counts emails that already existed in this workspace.</p>
          )}
        </div>
      )}
    </Modal>
  )
}
