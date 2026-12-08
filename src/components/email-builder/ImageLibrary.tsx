import { Check, ImagePlus, Images, Loader2, Trash2, Upload, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
    dataUrlToBlob,
    deleteImage,
    listImages,
    uploadImage,
    validateImageFile,
    type Asset,
} from '../../services/assetService'

// ── Workspace image library ─────────────────────────────────────────
// Images are uploaded once to storage and referenced by URL, so emails
// stay small (no embedded base64) and every email in the workspace can
// reuse them.

function formatSize(bytes: number) {
    return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function ImageLibraryDialog({ onPick, onClose }: { onPick: (url: string) => void; onClose: () => void }) {
    const [images, setImages] = useState<Asset[] | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [uploading, setUploading] = useState(0)
    const [dragOver, setDragOver] = useState(false)
    const fileRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        listImages()
            .then(setImages)
            .catch((err: Error) => {
                setImages([])
                setError(err.message)
            })
    }, [])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    const upload = useCallback(async (files: FileList | File[]) => {
        setError(null)
        for (const file of Array.from(files)) {
            const problem = validateImageFile(file)
            if (problem) {
                setError(`${file.name}: ${problem}`)
                continue
            }
            setUploading((n) => n + 1)
            try {
                const asset = await uploadImage(file)
                setImages((prev) => [asset, ...(prev ?? []).filter((a) => a._id !== asset._id)])
            } catch (err: any) {
                setError(`${file.name}: ${err.message || 'Upload failed'}`)
            } finally {
                setUploading((n) => n - 1)
            }
        }
    }, [])

    const remove = async (asset: Asset) => {
        if (!window.confirm(`Delete “${asset.originalName}”? Emails already sent keep working only if they don’t use it.`)) return
        try {
            await deleteImage(asset._id)
            setImages((prev) => (prev ?? []).filter((a) => a._id !== asset._id))
        } catch (err: any) {
            setError(err.message || 'Delete failed')
        }
    }

    return createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-surface rounded-xl w-full max-w-4xl h-[80vh] flex flex-col border border-line shadow-xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
                onDragOver={(e) => {
                    e.preventDefault()
                    setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                    e.preventDefault()
                    setDragOver(false)
                    if (e.dataTransfer.files.length) upload(e.dataTransfer.files)
                }}
            >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
                    <div>
                        <h3 className="font-serif text-[16px] font-semibold text-ink">Image library</h3>
                        <p className="text-[12px] text-ink-muted">Shared by every email in this workspace. PNG, JPG, GIF or WebP up to 5MB.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            ref={fileRef}
                            type="file"
                            multiple
                            accept="image/png,image/jpeg,image/gif,image/webp"
                            className="hidden"
                            onChange={(e) => {
                                if (e.target.files) upload(e.target.files)
                                e.target.value = ''
                            }}
                        />
                        <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-medium"
                        >
                            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Upload
                        </button>
                        <button type="button" onClick={onClose} title="Close" className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line text-ink-muted hover:text-ink">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {error && <div className="mx-5 mt-3 p-2.5 rounded-md border border-error/30 bg-error/5 text-[12px] text-error">{error}</div>}

                <div className={`flex-1 overflow-y-auto p-5 ${dragOver ? 'bg-accent-soft/40' : ''}`}>
                    {images === null ? (
                        <div className="h-full flex items-center justify-center text-ink-muted text-[13px] gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" /> Loading images…
                        </div>
                    ) : images.length === 0 && !uploading ? (
                        <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="w-full h-full min-h-[240px] rounded-lg border-2 border-dashed border-line flex flex-col items-center justify-center gap-2 text-ink-muted hover:border-accent/50 hover:text-accent"
                        >
                            <ImagePlus className="w-8 h-8" />
                            <span className="text-[13px] font-medium">Drop images here or click to upload</span>
                        </button>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {Array.from({ length: uploading }, (_, i) => (
                                <div key={`up-${i}`} className="aspect-square rounded-lg border border-line bg-surface-sunken/60 flex items-center justify-center">
                                    <Loader2 className="w-5 h-5 animate-spin text-ink-subtle" />
                                </div>
                            ))}
                            {images.map((img) => (
                                <div key={img._id} className="group relative rounded-lg border border-line overflow-hidden bg-[repeating-conic-gradient(#f4f4f5_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
                                    <button type="button" onClick={() => onPick(img.url)} className="block w-full aspect-square" title="Use this image">
                                        <img src={img.url} alt={img.originalName} loading="lazy" className="w-full h-full object-contain" />
                                    </button>
                                    <div className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-surface/95 border-t border-line">
                                        <div className="text-[11px] text-ink truncate">{img.originalName}</div>
                                        <div className="text-[10px] text-ink-subtle">{formatSize(img.sizeBytes)}</div>
                                    </div>
                                    <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button type="button" onClick={() => onPick(img.url)} title="Use" className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-accent text-white shadow">
                                            <Check className="w-3.5 h-3.5" />
                                        </button>
                                        <button type="button" onClick={() => remove(img)} title="Delete" className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-surface text-ink-muted hover:text-error shadow border border-line">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    )
}

/**
 * Image source control: URL input + Upload + Library. Embedded (data:)
 * images from older templates get a one-click "move to library".
 */
export function ImageField({ value, onChange, placeholder = 'https://…' }: { value: string | undefined; onChange: (url: string) => void; placeholder?: string }) {
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const fileRef = useRef<HTMLInputElement>(null)
    const embedded = !!value?.startsWith('data:')

    const uploadBlob = async (blob: Blob, name?: string) => {
        setError(null)
        const problem = validateImageFile(blob)
        if (problem) return setError(problem)
        setBusy(true)
        try {
            const asset = await uploadImage(blob, name)
            onChange(asset.url)
        } catch (err: any) {
            setError(err.message || 'Upload failed')
        } finally {
            setBusy(false)
        }
    }

    const btn = 'flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-line text-[12px] text-ink hover:border-line-strong disabled:opacity-50'

    return (
        <div className="space-y-1.5">
            {embedded ? (
                <div className="p-2.5 rounded-md border border-warning/40 bg-warning/5 text-[11.5px] text-ink leading-snug">
                    This image is embedded in the email, which makes it heavy and can get it clipped by Gmail.
                    <button
                        type="button"
                        disabled={busy}
                        onClick={async () => uploadBlob(await dataUrlToBlob(value!), 'embedded-image')}
                        className="mt-2 w-full h-7 rounded-md bg-accent hover:bg-accent-hover text-white text-[12px] font-medium disabled:opacity-50"
                    >
                        {busy ? 'Moving…' : 'Move to image library'}
                    </button>
                </div>
            ) : (
                <input
                    value={value ?? ''}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="w-full h-8 px-2.5 text-[12.5px] bg-surface border border-line rounded-md text-ink placeholder:text-ink-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 hover:border-line-strong"
                />
            )}
            <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="hidden"
                onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) uploadBlob(file)
                    e.target.value = ''
                }}
            />
            <div className="flex gap-1.5">
                <button type="button" className={btn} disabled={busy} onClick={() => fileRef.current?.click()}>
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Upload
                </button>
                <button type="button" className={btn} onClick={() => setOpen(true)}>
                    <Images className="w-3.5 h-3.5" /> Library
                </button>
            </div>
            {error && <p className="text-[11.5px] text-error">{error}</p>}
            {open && (
                <ImageLibraryDialog
                    onClose={() => setOpen(false)}
                    onPick={(url) => {
                        onChange(url)
                        setOpen(false)
                    }}
                />
            )}
        </div>
    )
}
