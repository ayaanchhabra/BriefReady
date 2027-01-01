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

/** The decisions behind large projects. */
const LARGE: Topic[] = [
  { key: 'plan', label: 'Area plan', pattern: /\b(master ?plans?|(urban|city|town|village|district|regional) (development )?plan(ning)?|smart cit(y|ies)|townships?|(re)?development of)\b/i,
    nodes: [n('boundary', 'Exact area', 'Which exact area is inside the plan?', 'dealbreaker'), n('approval', 'Government approval', 'Which government body approves the plan?', 'dealbreaker'), n('consult', 'Talking to residents', 'When and how are residents asked for their opinion?'), n('data', 'Maps and surveys', 'Who gives the maps, land records and surveys?'), n('change', 'Later changes', 'Who may change the plan after it is approved?', 'later')],
    acceptance: ['The plan shows the agreed area and every agreed part', 'The responsible government body has accepted the plan'], interpretations: ['A report with maps only', 'A full plan ready for approval', 'The plan and help to carry it out'] },
  { key: 'build', label: 'Building work', pattern: /\b(hospitals?|factor(y|ies)|buildings?|hotels?|malls?|houses?|villas?|bridges?|flyovers?|highways?|roads?|tunnels?|metro (line|rail)|airports?|warehouses?|schools?|colleges?|(solar|wind|power|water|treatment) (power )?(plants?|farms?)|water supply (projects?|schemes?))\b/i,
    nodes: [n('land', 'Land', 'Who owns the land, and is it ready?', 'dealbreaker'), n('permits', 'Permits', 'Who gets each permit, and by when?', 'dealbreaker'), n('contractor', 'Contractor', 'Who chooses and pays the contractors?'), n('safety', 'Safety', 'Who is responsible for safety at the site?'), n('inspect', 'Checks', 'Who checks the work at each stage?'), n('defects', 'Defects', 'Who repairs defects after handover, and for how long?')],
    acceptance: ['All required permits and final certificates are in hand', 'A joint inspection has been done and every defect is listed'], interpretations: ['Design and drawings only', 'Building work only', 'Everything from design to handover'] },
  { key: 'campaign', label: 'Campaign', pattern: /\b((marketing|ad|advertising|awareness|brand|sales|email) campaigns?|(launch|marketing|media) plans?|product launch)\b/i,
    nodes: [n('audience', 'Audience', 'Who exactly should it reach?', 'dealbreaker'), n('spend', 'Ad spend', 'Is the money for the ads part of the budget?', 'dealbreaker'), n('approve', 'Content approval', 'Who approves each ad, and how fast?'), n('measure', 'Result', 'Which number shows that it worked?'), n('complaints', 'Bad reactions', 'Who answers complaints and bad comments?', 'later')],
    acceptance: ['Every ad was approved before it ran', 'A final report shows the agreed numbers'], interpretations: ['Ideas and a plan only', 'Ideas, content and running the ads'] },
  { key: 'system', label: 'Company system', pattern: /\b(erp|crm|hrms|sap|salesforce|management (system|software)|(data|cloud|system) migration)\b/i,
    nodes: [n('data', 'Old data', 'Which old data must be moved, and who checks it?', 'dealbreaker'), n('connect', 'Other systems', 'Which systems must it connect to?', 'dealbreaker'), n('access', 'Access', 'Who may see and change what?'), n('training', 'Training', 'Who trains the users?'), n('fallback', 'If it fails', 'How do we go back to the old system if the start goes wrong?'), n('support', 'Support', 'Who helps users after the start, and for how long?')],
    acceptance: ['A sample of old data was checked and is correct in the new system', 'People from each team finished their daily tasks in a test'], interpretations: ['Set up a ready product', 'Change a ready product to fit', 'Build a new system'] },
  { key: 'data', label: 'Data and AI', pattern: /\b((sales|kpi|analytics|management|data|power bi) dashboards?|data (warehouse|platform|pipeline|analysis|analytics)|machine learning|forecast(ing)?|(prediction|recommendation|ai|ml) (model|system|tool)s?|ai chatbots?)\b/i,
    nodes: [n('source', 'Data source', 'Where does the data come from, and who gives access?', 'dealbreaker'), n('meaning', 'Meaning of numbers', 'How exactly is each number calculated?'), n('wrong', 'Wrong results', 'What happens when a result is wrong?'), n('privacy', 'Private data', 'Does the data include personal details?'), n('update', 'Updates', 'How often must the data be updated?')],
    acceptance: ['The numbers match a hand-checked sample', 'The agreed people can open it, and others cannot'], interpretations: ['A report that is updated by hand', 'A live dashboard', 'A model that predicts'] },
  { key: 'training', label: 'Training', pattern: /\b(training|workshops?|courses?|onboarding)\b/i,
    nodes: [n('level', 'Level', 'What do the learners know already?'), n('time', 'Time', 'On which days and for how many hours?'), n('material', 'Material', 'Who makes the material, and who may use it later?'), n('test', 'Check', 'How will you check what people learned?')],
    acceptance: ['Every agreed session was held', 'The learners took the agreed test'], interpretations: ['One talk', 'Several practical sessions', 'An online course'] },
  { key: 'event', label: 'Event', pattern: /\b(conferences?|seminars?|summits?|exhibitions?|festivals?|weddings?|concerts?|(press|launch|college|company|annual) (events?|day|functions?)|event management)\b/i,
    nodes: [n('venue', 'Venue', 'Who books and pays for the venue?', 'dealbreaker'), n('guests', 'Number of guests', 'What is the highest number of guests?', 'dealbreaker'), n('permission', 'Permissions', 'Who gets the police, fire and music permissions?'), n('cancel', 'Cancelling', 'What is paid if the event is cancelled or moved?'), n('onday', 'On the day', 'Who is in charge on the day?')],
    acceptance: ['Every booking is confirmed in writing before the event', 'The agreed person checked the venue before guests arrived'], interpretations: ['Planning only', 'Planning and running the event'] },
]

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
  ...LARGE,
]
export const isLarge = (t: Topic) => LARGE.includes(t)
/** A "sales dashboard" shows data, so the questions about an admin area do not fit it. */
export const topicsOf = (text: string) => TOPICS.filter((t, _, all) => t.pattern.test(text) && !(t.key === 'dashboard' && all.find(x => x.key === 'data')!.pattern.test(text)))
export const textOf = (r: Pick<Requirement, 'title' | 'quote' | 'description'>) => `${r.title} ${r.quote ?? ''}`

/** Categories that can only have one answer, so a later statement replaces or contradicts an earlier one. */
const MANY = new Set(['objective', 'deliverable', 'feature', 'page', 'pages', 'content', 'responsibility', 'client_responsibility', 'freelancer_responsibility', 'constraint', 'exclusion', 'other', 'functionality', 'formats', 'platforms', 'size_count', 'size_people'])
export const isSingle = (category: string) => !MANY.has(category)
export const words = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(w => !STOP.has(w)).map(w => w.replace(/s$/, '')))
const STOP = new Set('the and for with that this need needs want wants should have has can will please add also our you your not without from launch page website app site'.split(' '))
export const normal = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
