import type { Priority, Requirement } from '@briefready/shared'

export interface TopicNode { key: string; label: string; question: string; priority: Priority }
export interface Topic {
  key: string; label: string; pattern: RegExp
  nodes: TopicNode[]
  /** Suggested acceptance tests. They stay "proposed" until someone approves them. */
  acceptance: string[]
  interpretations: string[]
}
const n = (key: string, label: string, question: string, priority: Priority = 'important'): TopicNode => ({ key, label, question, priority })

export const TOPICS: Topic[] = [
  { key: 'payments', label: 'Payments', pattern: /\b(payments?|pay online|deposits?|checkout|upi|razorpay|stripe|card payments?)\b/i,
    nodes: [n('methods', 'Payment methods', 'Which payment methods should customers be able to use?', 'dealbreaker'), n('failures', 'Failed payments', 'What should happen when a payment fails?'), n('refunds', 'Refunds', 'Who handles refunds, and how?'), n('confirmation', 'Payment confirmation', 'How should customers be told that a payment worked?'), n('history', 'Payment history', 'Who needs to see past payments?', 'later')],
    acceptance: ['A customer can complete a test payment', 'A failed payment shows a clear message and takes no money'],
    interpretations: ['A payment link', 'Card and UPI checkout on the site', 'Checkout with refunds and payment history'] },
  { key: 'booking', label: 'Booking', pattern: /\b(bookings?|appointments?|reservations?|book (a|an|online)|schedul(e|ing))\b/i,
    nodes: [n('availability', 'Available times', 'Who sets the available times, and how often do they change?', 'dealbreaker'), n('confirmation', 'Confirmation', 'Is a booking confirmed at once, or does staff approve it?', 'dealbreaker'), n('cancel', 'Cancelling', 'Can customers cancel, and until when?'), n('reschedule', 'Rescheduling', 'Can customers move a booking themselves?'), n('double', 'Double booking', 'What should happen if two people choose the same slot?')],
    acceptance: ['A customer can select a free slot', 'The booking is confirmed immediately', 'Nobody else can take the same slot'],
    interpretations: ['A request form that staff approve', 'Instant booking with live availability'] },
  { key: 'login', label: 'Login', pattern: /\b(log ?in|sign ?in|sign ?up|accounts?|authentication)\b/i,
    nodes: [n('method', 'Sign-in method', 'How should people sign in: email, phone or Google?', 'dealbreaker'), n('reset', 'Password recovery', 'Do people need to recover a forgotten password?'), n('roles', 'User roles', 'Are there different types of user, such as admin and customer?', 'dealbreaker')],
    acceptance: ['A person can sign in and sign out', 'A wrong password shows a clear message'],
    interpretations: ['Email and password only', 'Google or phone sign-in', 'Password recovery included', 'Different roles with different access'] },
  { key: 'contact_form', label: 'Contact form', pattern: /\b(contact|enquiry|inquiry) form\b/i,
    nodes: [n('fields', 'Form fields', 'Which details should visitors fill in?'), n('recipient', 'Where messages go', 'Which email address should receive the messages?'), n('spam', 'Spam protection', 'Is spam protection needed?', 'later')],
    acceptance: ['A visitor can send the contact form', 'The message reaches the agreed address'],
    interpretations: ['A form that sends an email', 'A form that also saves messages'] },
  { key: 'shop', label: 'Online shop', pattern: /\b(e-?commerce|online (shop|store|order(s|ing)?)|shopping cart|sell online)\b/i,
    nodes: [n('products', 'Product updates', 'Who adds and updates products?', 'dealbreaker'), n('delivery', 'Delivery', 'Which areas do you deliver to, and at what cost?'), n('stock', 'Stock', 'Should items show as sold out automatically?')],
    acceptance: ['A customer can place an order', 'The business is told about each new order'],
    interpretations: ['A catalogue with orders by message', 'A full shop with cart and payment'] },
  { key: 'dashboard', label: 'Admin dashboard', pattern: /\b(admin|dashboard|cms|back ?end panel)\b/i,
    nodes: [n('users', 'Who uses it', 'Who will use the dashboard?'), n('actions', 'What they can change', 'What should they be able to change?', 'dealbreaker')],
    acceptance: ['An admin can sign in and make an agreed change'],
    interpretations: ['View only', 'Edit content', 'Manage users and content'] },
  { key: 'photos', label: 'Photos', pattern: /\b(photos?|pictures?|images?|gallery)\b/i,
    nodes: [n('delivery', 'When photos arrive', 'When will the photos be ready?'), n('rights', 'Permission to use', 'Do you have permission to use every photo?'), n('editing', 'Photo editing', 'Do the photos need editing?', 'later')],
    acceptance: [], interpretations: ['Use photos exactly as sent', 'Crop and edit them first'] },
]
export const topicsOf = (text: string) => TOPICS.filter(t => t.pattern.test(text))
export const textOf = (r: Pick<Requirement, 'title' | 'quote' | 'description'>) => `${r.title} ${r.quote ?? ''}`

/** Categories that can only have one answer, so a later statement replaces or contradicts an earlier one. */
const MANY = new Set(['objective', 'deliverable', 'feature', 'page', 'pages', 'content', 'responsibility', 'client_responsibility', 'freelancer_responsibility', 'constraint', 'exclusion', 'other', 'functionality', 'formats', 'platforms'])
export const isSingle = (category: string) => !MANY.has(category)
export const words = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(w => !STOP.has(w)).map(w => w.replace(/s$/, '')))
const STOP = new Set('the and for with that this need needs want wants should have has can will please add also our you your not without from launch page website app site'.split(' '))
export const normal = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
