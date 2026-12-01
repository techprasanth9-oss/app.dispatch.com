import DOMPurify from 'dompurify'

// Client-side mirror of the backend sanitiser. Anything rendered into the
// builder canvas with innerHTML goes through here first — templates are
// shared across a workspace, so stored content is untrusted.

const RICH_TEXT = {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'a', 'br', 'span', 'sup', 'sub', 'code'],
    ALLOWED_ATTR: ['href', 'target', 'title', 'style'],
    ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:|#|\{\{)/i,
}

export function sanitizeRichText(html: string): string {
    return DOMPurify.sanitize(html, RICH_TEXT) as unknown as string
}

export function sanitizeCustomHtml(html: string): string {
    return DOMPurify.sanitize(html, {
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'style', 'link', 'meta'],
        ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:|#|\{\{|data:image\/)/i,
    }) as unknown as string
}
