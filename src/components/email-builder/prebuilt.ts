import { createColumn, spacing, uid, type BrandKit, type Section } from './document'

// Ready-made sections for the "Sections" palette. Each factory returns a
// fresh section with new ids so the same preset can be dropped repeatedly.
// The workspace brand kit, when set, supplies logo, footer and socials.

/** ISO timestamp one week from now at the given UTC hour. */
const nextWeekAt = (hourUtc: number) => {
    const d = new Date(Date.now() + 7 * 86400e3)
    d.setUTCHours(hourUtc, 0, 0, 0)
    return d.toISOString()
}

const img = (w: number, h: number, text: string, bg = 'e4e4e7', fg = '71717a') =>
    `https://placehold.co/${w}x${h}/${bg}/${fg}/png?text=${encodeURIComponent(text)}`

export const PREBUILT_SECTIONS: Record<string, { label: string; description: string; create: (brand?: BrandKit | null) => Section }> = {
    header: {
        label: 'Header',
        description: 'Logo and navigation',
        create: (brand) => ({
            id: uid(),
            padding: spacing(20, 24),
            stackOnMobile: true,
            columns: [
                createColumn([{ id: uid(), type: 'image', src: brand?.logoUrl || img(240, 64, 'LOGO'), alt: brand?.companyName || 'Company logo', width: 120, align: 'left', padding: spacing(0) }], 40),
                {
                    ...createColumn([{ id: uid(), type: 'menu', align: 'right', fontSize: 14, items: [{ label: 'Shop', href: 'https://' }, { label: 'About', href: 'https://' }, { label: 'Contact', href: 'https://' }], padding: spacing(8, 0) }], 60),
                    verticalAlign: 'middle',
                },
            ],
        }),
    },
    hero: {
        label: 'Hero',
        description: 'Image, headline, copy and CTA',
        create: (brand) => ({
            id: uid(),
            padding: spacing(0, 0),
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'image', src: img(1200, 600, 'Hero image'), alt: 'Hero image', padding: spacing(0) },
                    { id: uid(), type: 'heading', level: 1, html: 'Introducing something new', align: 'center', padding: { top: 32, right: 32, bottom: 8, left: 32 } },
                    { id: uid(), type: 'text', html: 'One or two sentences on why this matters to {{first_name|you}}. Keep it short — most readers skim.', align: 'center', padding: { top: 0, right: 40, bottom: 8, left: 40 } },
                    { id: uid(), type: 'button', text: 'Learn more', href: 'https://', align: 'center', borderRadius: brand?.buttonRadius ?? 6, padding: { top: 16, right: 0, bottom: 40, left: 0 } },
                ]),
            ],
        }),
    },
    features: {
        label: 'Features',
        description: 'Three columns with icon, title and text',
        create: () => ({
            id: uid(),
            padding: spacing(32, 16),
            stackOnMobile: true,
            columns: [1, 2, 3].map((n) =>
                createColumn(
                    [
                        { id: uid(), type: 'image', src: img(96, 96, String(n), 'eef2ff', '4f46e5'), alt: '', width: 48, align: 'center', padding: spacing(0, 8) },
                        { id: uid(), type: 'heading', level: 3, html: `Feature ${n}`, align: 'center', padding: { top: 12, right: 8, bottom: 4, left: 8 } },
                        { id: uid(), type: 'text', html: 'A short line describing the benefit.', align: 'center', fontSize: 14, padding: spacing(0, 8) },
                    ],
                    n === 3 ? 33.34 : 33.33,
                ),
            ),
        }),
    },
    product: {
        label: 'Products',
        description: 'Two products side by side',
        create: (brand) => ({
            id: uid(),
            padding: spacing(24, 16),
            stackOnMobile: true,
            columns: ['Product one', 'Product two'].map((name) =>
                createColumn(
                    [
                        { id: uid(), type: 'image', src: img(560, 560, name), alt: name, padding: spacing(0, 8), borderRadius: 8 },
                        { id: uid(), type: 'heading', level: 3, html: name, padding: { top: 12, right: 8, bottom: 2, left: 8 } },
                        { id: uid(), type: 'text', html: '<b>$49.00</b>', padding: spacing(0, 8) },
                        { id: uid(), type: 'button', text: 'Shop now', href: 'https://', align: 'left', fontSize: 14, borderRadius: brand?.buttonRadius ?? 6, padding: { top: 8, right: 8, bottom: 0, left: 8 } },
                    ],
                    50,
                ),
            ),
        }),
    },
    imageText: {
        label: 'Image + text',
        description: 'Picture beside a short story',
        create: (brand) => ({
            id: uid(),
            padding: spacing(24),
            stackOnMobile: true,
            columns: [
                createColumn([{ id: uid(), type: 'image', src: img(560, 420, 'Image'), alt: '', padding: spacing(0, 8), borderRadius: 8 }], 50),
                {
                    ...createColumn(
                        [
                            { id: uid(), type: 'heading', level: 2, html: 'Tell the story', padding: spacing(4, 8) },
                            { id: uid(), type: 'text', html: 'Pair a strong image with two or three lines of supporting copy.', padding: spacing(4, 8) },
                            { id: uid(), type: 'button', text: 'Read more', href: 'https://', align: 'left', borderRadius: brand?.buttonRadius ?? 6, padding: spacing(8, 8) },
                        ],
                        50,
                    ),
                    verticalAlign: 'middle',
                },
            ],
        }),
    },
    testimonial: {
        label: 'Testimonial',
        description: 'Customer quote with name',
        create: () => ({
            id: uid(),
            padding: spacing(40, 48),
            backgroundColor: '#fafafa',
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'text', html: '<i>“This changed how our whole team works. I can’t imagine going back.”</i>', align: 'center', fontSize: 20, lineHeight: 1.5 },
                    { id: uid(), type: 'text', html: '<b>Alex Morgan</b> · Head of Growth, Acme', align: 'center', fontSize: 14, color: '#71717a' },
                ]),
            ],
        }),
    },
    cta: {
        label: 'Call to action',
        description: 'Coloured banner with button',
        create: (brand) => ({
            id: uid(),
            padding: spacing(40, 32),
            backgroundColor: '#18181b',
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'heading', level: 2, html: 'Ready when you are', align: 'center', color: '#ffffff' },
                    { id: uid(), type: 'text', html: 'Start your free trial today. No card required.', align: 'center', color: '#d4d4d8' },
                    { id: uid(), type: 'button', text: 'Start free trial', href: 'https://', align: 'center', backgroundColor: '#ffffff', textColor: '#18181b', borderRadius: brand?.buttonRadius ?? 6, padding: spacing(16, 0) },
                ]),
            ],
        }),
    },
    receipt: {
        label: 'Order receipt',
        description: 'Line items, totals and order link',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32),
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'heading', level: 2, html: 'Thanks for your order, {{first_name|there}}' },
                    { id: uid(), type: 'text', html: 'Order <b>#{{order_number}}</b> · Placed {{order_date}}', fontSize: 14, color: '#71717a' },
                    {
                        id: uid(),
                        type: 'table',
                        headerRow: true,
                        columnAlign: ['left', 'center', 'right'],
                        rows: [
                            ['Item', 'Qty', 'Price'],
                            ['Product name', '1', '$49.00'],
                            ['Another product', '2', '$30.00'],
                        ],
                        padding: spacing(12, 0),
                    },
                    {
                        id: uid(),
                        type: 'table',
                        columnAlign: ['left', 'right'],
                        cellPadding: 6,
                        borderColor: '#ffffff',
                        rows: [
                            ['Subtotal', '$79.00'],
                            ['Shipping', '$5.00'],
                            ['<b>Total</b>', '<b>$84.00</b>'],
                        ],
                        padding: spacing(0),
                    },
                    { id: uid(), type: 'button', text: 'View your order', href: '{{order_url}}', align: 'center', borderRadius: brand?.buttonRadius ?? 6, padding: { top: 24, right: 0, bottom: 0, left: 0 } },
                ]),
            ],
        }),
    },
    pricing: {
        label: 'Pricing plans',
        description: 'Three plans with prices and CTAs',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32, 16),
            stackOnMobile: true,
            columns: [
                ['Starter', '$9', 'For individuals'],
                ['Pro', '$29', 'For growing teams'],
                ['Business', '$79', 'For larger companies'],
            ].map(([name, price, who], i) => ({
                ...createColumn(
                    [
                        { id: uid(), type: 'heading', level: 3, html: name, align: 'center' },
                        { id: uid(), type: 'heading', level: 1, html: `${price}<span style="font-size:14px;font-weight:400;">/mo</span>`, align: 'center', padding: spacing(4, 0) },
                        { id: uid(), type: 'text', html: who, align: 'center', fontSize: 14, color: '#71717a' },
                        { id: uid(), type: 'button', text: 'Choose plan', href: 'https://', align: 'center', fontSize: 14, borderRadius: brand?.buttonRadius ?? 6, padding: spacing(12, 0) },
                    ],
                    i === 2 ? 33.34 : 33.33,
                ),
                padding: spacing(16, 8),
                ...(i === 1 ? { backgroundColor: '#f4f4f5' } : {}),
            })),
        }),
    },
    event: {
        label: 'Event invite',
        description: 'Date, time, location and RSVP',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32),
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'text', html: '<b>YOU’RE INVITED</b>', align: 'center', fontSize: 12, color: '#71717a' },
                    { id: uid(), type: 'heading', level: 1, html: 'Live product walkthrough', align: 'center' },
                    {
                        id: uid(),
                        type: 'table',
                        bordered: true,
                        columnAlign: ['left', 'left'],
                        rows: [
                            ['<b>Date</b>', 'Thursday, March 12'],
                            ['<b>Time</b>', '5:00 PM GMT (45 minutes)'],
                            ['<b>Where</b>', 'Online — link sent after you register'],
                        ],
                        padding: spacing(16, 0),
                    },
                    { id: uid(), type: 'button', text: 'Save my seat', href: 'https://', align: 'center', borderRadius: brand?.buttonRadius ?? 6, padding: spacing(8, 0) },
                    {
                        id: uid(),
                        type: 'calendar',
                        title: 'Live product walkthrough',
                        start: nextWeekAt(17),
                        durationMinutes: 45,
                        location: 'Online',
                        providers: ['google', 'outlook', 'apple'],
                        label: 'Add it to your calendar',
                        align: 'center',
                        borderRadius: brand?.buttonRadius ?? 6,
                    },
                ]),
            ],
        }),
    },
    promo: {
        label: 'Promo code',
        description: 'Offer headline with a coupon',
        create: (brand) => ({
            id: uid(),
            padding: spacing(40, 32),
            backgroundColor: '#fef3c7',
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'badge', text: 'Weekend sale', align: 'center' },
                    { id: uid(), type: 'heading', level: 1, html: '20% off everything', align: 'center' },
                    { id: uid(), type: 'text', html: 'This weekend only. Treat yourself, {{first_name|friend}}.', align: 'center' },
                    { id: uid(), type: 'coupon', code: 'WEEKEND20', label: 'Use code at checkout', align: 'center', backgroundColor: '#ffffff', padding: spacing(16, 0) },
                    { id: uid(), type: 'countdown', endsAt: new Date(Date.now() + 3 * 86400e3).toISOString(), align: 'center', padding: { top: 0, right: 0, bottom: 16, left: 0 } },
                    { id: uid(), type: 'button', text: 'Shop the sale', href: 'https://', align: 'center', borderRadius: brand?.buttonRadius ?? 6 },
                    { id: uid(), type: 'text', html: 'Ends Sunday at midnight. Cannot be combined with other offers.', align: 'center', fontSize: 12, color: '#71717a', padding: { top: 16, right: 0, bottom: 0, left: 0 } },
                ]),
            ],
        }),
    },
    stats: {
        label: 'Stats',
        description: 'Three headline numbers',
        create: () => ({
            id: uid(),
            padding: spacing(32, 16),
            stackOnMobile: true,
            columns: [
                ['12k+', 'Customers'],
                ['99.9%', 'Uptime'],
                ['4.9/5', 'Average rating'],
            ].map(([n, label], i) =>
                createColumn(
                    [
                        { id: uid(), type: 'heading', level: 1, html: n, align: 'center', fontSize: 36, padding: spacing(0) },
                        { id: uid(), type: 'text', html: label, align: 'center', fontSize: 14, color: '#71717a', padding: spacing(4, 0) },
                    ],
                    i === 2 ? 33.34 : 33.33,
                ),
            ),
        }),
    },
    steps: {
        label: 'Onboarding steps',
        description: 'Progress bar and next steps',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32),
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'heading', level: 2, html: 'You’re almost set up' },
                    { id: uid(), type: 'progress', value: 40, label: '2 of 5 steps done', padding: spacing(8, 0) },
                    { id: uid(), type: 'list', ordered: true, items: ['<s>Create your account</s>', '<s>Verify your email</s>', '<b>Invite your team</b>', 'Connect your tools', 'Send your first campaign'] },
                    { id: uid(), type: 'button', text: 'Continue setup', href: 'https://', align: 'left', borderRadius: brand?.buttonRadius ?? 6 },
                ]),
            ],
        }),
    },
    articles: {
        label: 'Article list',
        description: 'Newsletter stories with thumbnails',
        create: () => ({
            id: uid(),
            padding: spacing(24),
            stackOnMobile: true,
            columns: [
                createColumn(
                    [1, 2].flatMap((n) => [
                        { id: uid(), type: 'image' as const, src: img(400, 260, `Story ${n}`), alt: '', borderRadius: 6, padding: spacing(8, 0) },
                    ]),
                    33,
                ),
                createColumn(
                    [1, 2].flatMap((n) => [
                        { id: uid(), type: 'heading' as const, level: 3 as const, html: `<a href="https://">Story headline ${n}</a>`, padding: { top: 8, right: 0, bottom: 4, left: 0 } },
                        { id: uid(), type: 'text' as const, html: 'A one-line summary that makes people want to click through.', fontSize: 14, padding: { top: 0, right: 0, bottom: n === 1 ? 52 : 8, left: 0 } },
                    ]),
                    67,
                ),
            ],
        }),
    },
    note: {
        label: 'Personal note',
        description: 'Letter from the founder with signature',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32),
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'text', html: 'Hi {{first_name|there}},' },
                    { id: uid(), type: 'text', html: 'I wanted to personally thank you for joining. We built this because we were tired of tools that get in the way. If anything feels off, just hit reply. I read every message.' },
                    { id: uid(), type: 'signature', name: brand?.companyName ? `The ${brand.companyName} team` : 'Alex Morgan', title: brand?.companyName ? undefined : 'Founder, Acme', imageUrl: brand?.logoUrl || img(112, 112, 'AM'), padding: { top: 16, right: 0, bottom: 0, left: 0 } },
                ]),
            ],
        }),
    },
    app: {
        label: 'App download',
        description: 'Pitch with App Store and Google Play buttons',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32, 24),
            backgroundColor: '#f4f4f5',
            stackOnMobile: true,
            columns: [
                {
                    ...createColumn(
                        [
                            { id: uid(), type: 'heading', level: 2, html: 'Take it with you' },
                            { id: uid(), type: 'text', html: 'Get the app for iPhone and Android.', padding: spacing(0) },
                        ],
                        60,
                    ),
                    verticalAlign: 'middle',
                },
                {
                    ...createColumn(
                        [
                            { id: uid(), type: 'button', text: 'Download on the App Store', href: 'https://apps.apple.com/', fullWidth: true, backgroundColor: '#000000', fontSize: 14, borderRadius: brand?.buttonRadius ?? 6, padding: spacing(4, 0) },
                            { id: uid(), type: 'button', text: 'Get it on Google Play', href: 'https://play.google.com/', fullWidth: true, backgroundColor: '#000000', fontSize: 14, borderRadius: brand?.buttonRadius ?? 6, padding: spacing(4, 0) },
                        ],
                        40,
                    ),
                    verticalAlign: 'middle',
                },
            ],
        }),
    },
    feedback: {
        label: 'Feedback request',
        description: 'NPS question with 0–10 scores',
        create: () => ({
            id: uid(),
            padding: spacing(32),
            stackOnMobile: true,
            columns: [
                createColumn([
                    { id: uid(), type: 'heading', level: 2, html: 'Quick question, {{first_name|there}}', align: 'center' },
                    { id: uid(), type: 'text', html: 'It takes one click and helps us more than you know.', align: 'center' },
                    {
                        id: uid(),
                        type: 'rating',
                        mode: 'nps',
                        question: 'How likely are you to recommend us to a friend?',
                        url: '{{survey_url}}',
                        lowLabel: 'Not likely',
                        highLabel: 'Very likely',
                        align: 'center',
                        padding: spacing(12, 0),
                    },
                ]),
            ],
        }),
    },
    footer: {
        label: 'Footer',
        description: 'Social links, address and unsubscribe',
        create: (brand) => ({
            id: uid(),
            padding: spacing(32, 24),
            backgroundColor: '#f4f4f5',
            stackOnMobile: true,
            columns: [
                createColumn([
                    {
                        id: uid(),
                        type: 'social',
                        align: 'center',
                        iconSize: 24,
                        links: brand?.social?.length
                            ? brand.social
                            : [
                                  { network: 'facebook', href: 'https://facebook.com/' },
                                  { network: 'x', href: 'https://x.com/' },
                                  { network: 'instagram', href: 'https://instagram.com/' },
                                  { network: 'linkedin', href: 'https://linkedin.com/' },
                              ],
                    },
                    {
                        id: uid(),
                        type: 'footer',
                        companyName: brand?.companyName || 'Acme Inc',
                        address: brand?.address || '123 Market Street, San Francisco, CA 94103',
                        note: 'You’re receiving this because you signed up with us.',
                        showViewInBrowser: true,
                        showUnsubscribe: true,
                        showPreferences: true,
                        align: 'center',
                    },
                ]),
            ],
        }),
    },
}
