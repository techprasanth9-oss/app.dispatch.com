import { afterEach, describe, expect, it, vi } from 'vitest'
import { uploadImage, validateImageFile } from '../assetService'

describe('validateImageFile', () => {
    it('accepts supported images under 5MB', () => {
        expect(validateImageFile(new Blob(['x'], { type: 'image/png' }))).toBeNull()
    })
    it('rejects SVG and oversized files', () => {
        expect(validateImageFile(new Blob(['<svg/>'], { type: 'image/svg+xml' }))).toMatch(/PNG, JPG/)
        expect(validateImageFile(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/jpeg' }))).toMatch(/under 5MB/)
    })
})

describe('uploadImage', () => {
    afterEach(() => vi.unstubAllGlobals())

    it('sends multipart form data without forcing a JSON content type', async () => {
        window.localStorage.setItem('mailix_ws', 'ws123')
        const fetchMock = vi.fn().mockResolvedValue(
            new Response(JSON.stringify({ success: true, data: { _id: 'a1', url: 'https://cdn.test/a.png' } }), { status: 201 }),
        )
        vi.stubGlobal('fetch', fetchMock)

        const asset = await uploadImage(new File(['png'], 'logo.png', { type: 'image/png' }))

        expect(asset.url).toBe('https://cdn.test/a.png')
        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toMatch(/\/workspaces\/ws123\/assets\/upload$/)
        expect(init.body).toBeInstanceOf(FormData)
        expect((init.body as FormData).get('file')).toBeInstanceOf(File)
        expect(init.headers['Content-Type']).toBeUndefined()
    })
})
