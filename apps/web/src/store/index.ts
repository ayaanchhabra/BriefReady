import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import { merge, repeats, type DeepResult } from '@briefready/nlp-engine'
import { answersIn, ourPart, withOurWords } from './logic/ourWords'
import type { ChecklistItem, Decision, HistoryEntry, Message, ProjectType, Question, Requirement, ScopeChange } from '@briefready/shared'
import type { Analyze, HistoryEvent, NodeState, Party, Project, SectionKey } from './logic/types'
import { reconcile, syncQuestions } from './logic/reconcile'
import { syncChecklist } from './logic/checklist'
import { compareScope } from './logic/scope'
import { answerProblem, isUnsure } from './logic/answers'
import { evidenceHolds, messageLabel, relocate } from './logic/evidence'
import { snapshotOf } from './logic/versions'
import { normal } from './logic/topics'

export type * from './logic/types'
export { withOurWords } from './logic/ourWords'

let analyze: Analyze = () => { throw new Error('Call configureStore({ analyze }) once when the app starts.') }
/** Person A's app wiring passes the engine in here, so the store never imports it directly. */
export const configureStore = (deps: { analyze: Analyze }) => { analyze = deps.analyze }

const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`
const now = () => new Date().toISOString()
const entry = (action: string, note?: string): HistoryEntry => ({ at: now(), action, ...(note ? { note } : {}) })

const LOOK_DONE = 'See the approved look'

type Note = Omit<HistoryEvent, 'id' | 'at'>
const log = (p: Project, ...notes: Note[]): Project => ({ ...p, history: [...p.history, ...notes.map(n => ({ ...n, id: uid('h'), at: now() }))] })
/** Each version is a full copy, and a browser keeps about 5 million characters. The first, the agreed and the newest versions always stay. */
const MOST_VERSIONS = 30, VERSION_ROOM = 2_000_000
const trimmed = (versions: Project['versions'], agreed?: number) => {
  const sizes = new Map(versions.map(v => [v.number, JSON.stringify(v).length]))
  const kept = [...versions]
  const room = () => kept.reduce((n, v) => n + sizes.get(v.number)!, 0)
  while (kept.length > 2 && (kept.length > MOST_VERSIONS || room() > VERSION_ROOM)) {
    const old = kept.slice(1, -1).filter(v => v.number !== agreed)
    const drop = old.find(v => !v.saved) ?? old[0]
    if (!drop) break
    kept.splice(kept.indexOf(drop), 1)
  }
  return kept
}
const withVersion = (p: Project, label: string, saved = false): Project => ({ ...p, versions: trimmed([...p.versions, { number: (p.versions.at(-1)?.number ?? 0) + 1, label, createdAt: now(), snapshot: snapshotOf(p), ...(saved ? { saved } : {}) }], p.agreed?.version) })
/** Recalculates everything that depends on requirements. Call after any change to them. */
const settle = (p: Project): Project => {
  const requirements = p.requirements.filter(r => !p.removedIds.includes(r.id))
  return { ...p, requirements, questions: syncQuestions(p, [], requirements), checklist: syncChecklist(p.checklist, requirements) }
}
const patchReq = (p: Project, id: string, patch: Partial<Requirement>): Project => ({ ...p, requirements: p.requirements.map(r => (r.id === id ? { ...r, ...patch, id } : r)) })
const active = (p: Project) => p.messages.filter(m => m.kind !== 'change_request' && !p.archivedMessageIds.includes(m.id))
const lastOrder = (p: Project) => Math.max(0, ...p.messages.map(m => m.order))
const addMessage = (p: Project, kind: Message['kind'], text: string, ours?: string[]): [Project, Message] => {
  const m: Message = { id: uid('msg'), kind, order: lastOrder(p) + 1, text, createdAt: now(), ...(ours ? { ours } : {}) }
  return [{ ...p, messages: [...p.messages, m] }, m]
}
/** A removed point cannot disagree with anything any more. */
const endConflicts = (p: Project, id: string): Project => {
  const r = p.requirements.find(x => x.id === id)
  return !r ? p : { ...p, contradictions: p.contradictions.map(c => (c.state === 'open' && (c.id.startsWith(`later:${id}:`) || (r.messageId && [c.evidenceA, c.evidenceB].some(e => e.messageId === r.messageId && r.start! < e.end && r.end! > e.start))) ? { ...c, state: 'resolved' as const } : c)) }
}
/** Moves every quote to where its words are now. A quote whose words are gone is flagged. */
const refit = (p: Project, only?: string): Project => {
  const stale = new Set(p.staleIds), overrides = { ...p.overrides }
  const requirements = p.requirements.map(r => {
    if (!r.messageId || (only && r.messageId !== only) || evidenceHolds(r, p.messages)) return r
    const moved = relocate(r, p.messages.find(m => m.id === r.messageId)?.text ?? '')
    const place = moved ? { start: moved.start, end: moved.end } : null
    if (place) { if (overrides[r.id]?.patch.quote) overrides[r.id] = { ...overrides[r.id], patch: { ...overrides[r.id].patch, ...place } }; return { ...r, ...place } }
    if (overrides[r.id]?.basis === 'approved') return r
    stale.add(r.id); delete overrides[r.id]
    return { ...r, status: 'unclear' as const, needsReview: true, quote: null, messageId: null, start: null, end: null }
  })
  return { ...p, requirements, overrides, staleIds: [...stale] }
}
/** A direct answer about the date, the budget or the number of pages replaces every other value that was found, and ends their contradictions. */
const dropOlder = (p: Project, r: Requirement): Project => {
  if (!['deadline', 'budget', 'page_count'].includes(r.category)) return p
  const same = p.requirements.filter(x => x.category === r.category && x.quote !== null)
  const touched = (e: { messageId: string; start: number; end: number }) => same.some(x => x.messageId === e.messageId && x.start! < e.end && x.end! > e.start)
  const older = same.filter(x => x.id !== r.id).map(x => x.id)
  return { ...p, requirements: p.requirements.filter(x => !older.includes(x.id)), removedIds: [...p.removedIds, ...older], contradictions: p.contradictions.map(c => (c.state === 'open' && (touched(c.evidenceA) || touched(c.evidenceB)) ? { ...c, state: 'resolved' as const } : c)) }
}
/** Our own engine always runs. A saved Deep Check is joined to it again each time. */
const reanalyse = (p: Project) => {
  const local = analyze(active(p), { projectType: p.projectType })
  const { project, notes } = reconcile(p, p.deep ? merge(local, p.deep.result, {}, active(p)) : local)
  return { project: settle(project), notes }
}

const matchOf = (d: Pick<Decision, 'freelancerAnswer' | 'clientAnswer'>): Decision['match'] =>
  d.freelancerAnswer === undefined || d.clientAnswer === undefined ? 'awaiting'
    : isUnsure(d.freelancerAnswer) || isUnsure(d.clientAnswer) ? 'unresolved'
      : normal(d.freelancerAnswer) === normal(d.clientAnswer) ? 'matching' : 'conflicting'

/** Points whose value is the client's own words, so "Yes" confirms those words. */
const VALUE = new Set(['deadline', 'budget', 'timeline', 'start_date'])
const NEXT: Record<string, string> = { deadline: 'What exact delivery date do you need?', budget: 'What is the most you want to spend?', timeline: 'How long should the whole project take, or when must it be finished?' }
/** "ASAP" as a deadline or "cheap" as a budget: the words hold no value yet. */
export const needsValue = (r: Requirement) => (r.category === 'deadline' || r.category === 'budget') && r.status !== 'confirmed' && !!r.quote && (!/\d/.test(r.quote) && !/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun|today|tomorrow|week|month)/i.test(r.quote) || /not a real date|already passed/.test(r.clarificationQuestion ?? ''))
/** Answers that can be saved: the question is open, and the answer is a real one. */
export const usable = (q: Question, answer: string) => q.state === 'open' && !isUnsure(answer) && !answerProblem(q, answer)
/** The request gives a number of pages and a list that does not fit it. */
function pageList(p: Project, id: string) {
  const c = p.contradictions.find(x => x.id === id)
  if (!c) return null
  const on = (e: typeof c.evidenceA, category: string) => p.requirements.filter(r => r.category === category && r.messageId === e.messageId && r.start! < e.end && r.end! > e.start)
  const names = on(c.evidenceB, 'page'), count = on(c.evidenceA, 'page_count')[0]
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  const wanted = Number(/\d+/.exec(c.evidenceA.quote)?.[0] ?? words.findIndex(w => c.evidenceA.quote.toLowerCase().startsWith(w)))
  return names.length > 1 && wanted > 0 && !on(c.evidenceB, 'page_count').length ? { count, names, list: c.evidenceB, wanted } : null
}

export interface Actions {
  startProject(text: string, options?: { projectType?: ProjectType; sample?: boolean }): void
  /** Adds a Deep Check. It is kept with the project, so later replies do not lose it. */
  addDeepCheck(result: DeepResult, messageIds: string[]): void
  setProjectType(type: ProjectType): void
  deleteProject(): void
  /** Closes the project when its message is removed. It can be brought back until a new one starts. */
  resetProject(): void
  undoReset(): void
  clearAllData(): void

  correctRequirement(id: string, patch: Partial<Pick<Requirement, 'title' | 'status' | 'category' | 'description' | 'priority' | 'needsReview'>>): void
  /** Drops the user's own correction, so the engine's reading shows again. */
  undoCorrection(id: string): void
  removeRequirement(id: string): void
  /** Turns words that led to no point into a point to ask about. */
  addFromWords(messageId: string, start: number, end: number): void
  /** Takes back the last click, but only when nothing else has changed since. */
  takeBack(before: Project, after: Project): boolean
  resolveContradiction(id: string, choose: 'earlier' | 'later'): void

  addReply(text: string): void
  importClientAnswers(answers: { questionId: string; answer: string }[]): void
  editMessageSource(messageId: string, text: string): void

  answerQuestion(id: string, answer: string): void
  editQuestion(id: string, text: string): void
  moveQuestion(id: string, by: -1 | 1): void
  removeQuestion(id: string): void
  addQuestion(text: string, options?: { requirementId?: string; priority?: Question['priority']; id?: string }): void

  recordAnswer(requirementId: string, who: Party, answer: string): void
  setFinalWording(requirementId: string, wording: string): void
  approveDecision(requirementId: string, who: Party): void

  /** Parts of the look that were approved one by one. Replaces the earlier list. */
  setLook(parts: { aspect: string; value: string }[]): void

  editBriefText(key: string, text: string): void
  resetBriefText(key: string): void
  addManualItem(section: SectionKey, text: string): void
  removeManualItem(id: string): void

  toggleChecklist(id: string): void
  editChecklist(id: string, text: string): void
  approveChecklist(id: string): void
  addChecklist(group: ChecklistItem['group'], text: string): void
  removeChecklist(id: string): void

  agreeScope(): void
  checkScopeChange(text: string): void
  setScopeChange(id: string, state: ScopeChange['state']): void

  setDependency(requirementId: string, node: { key: string; label: string; question: string; priority: Question['priority'] }, state: NodeState): void
  saveVersion(label: string): void
  restoreVersion(number: number): void
}
export interface StoreState extends Actions { project: Project | null; cleared: Project | null; storageError: string | null }

const NAME = 'briefready:project', DRAFT = 'briefready.draft'
const storage: StateStorage = {
  getItem: k => { try { return localStorage.getItem(k) } catch { return null } },
  setItem: (k, v) => {
    try { localStorage.setItem(k, v); if (useBrief.getState().storageError) useBrief.setState({ storageError: null }) }
    catch { if (!useBrief.getState().storageError) queueMicrotask(() => useBrief.setState({ storageError: 'Your latest changes could not be saved in this browser. Copy or export the brief before closing.' })) }
  },
  removeItem: k => { try { localStorage.removeItem(k) } catch { /* nothing to remove */ } },
}

export const useBrief = create<StoreState>()(persist((set, get) => {
  /** Runs an update on the open project. Errors from the engine leave the project untouched. */
  const edit = (fn: (p: Project) => Project) => { const p = get().project; if (p) set({ project: fn(p) }) }

  return {
    project: null, cleared: null, storageError: null,

    startProject(text, options) {
      if (!text.trim()) throw new Error('Paste a client request first.')
      const m: Message = { id: uid('msg'), kind: 'original', order: 0, text, createdAt: now() }
      const result = analyze([m], { projectType: options?.projectType })
      const blank: Project = {
        id: uid('project'), createdAt: now(), mode: options?.sample ? 'sample' : result.mode, projectType: options?.projectType ?? result.projectType, messages: [m], archivedMessageIds: [], sourceEdits: [],
        requirements: [], questions: [], ambiguities: [], contradictions: [], decisions: [], checklist: [], overrides: {}, corrections: {}, aliases: {}, alternatives: {}, removedIds: [], staleIds: [],
        edits: {}, manualItems: [], dependencies: {}, scopeChanges: [], versions: [], history: [], agreed: null,
      }
      const { project } = reconcile(blank, result)
      set({ cleared: null, project: withVersion(log(settle(project), { type: 'started', text: 'Project started from the original request', messageId: m.id }), 'Initial draft') })
    },
    addDeepCheck: (result, messageIds) => edit(p => {
      const { project, notes } = reanalyse({ ...p, deep: { result, messageIds } })
      return log(project, { type: 'deep_check', text: 'Deep Check added. Points that only the AI found are marked Unclear until you check them.' }, ...notes)
    }),
    setProjectType: type => edit(p => reanalyse({ ...p, projectType: type }).project),
    deleteProject: () => set({ project: null, cleared: null }),
    resetProject: () => { const { project } = get(); if (project) set({ project: null, cleared: project }) },
    undoReset: () => { const { cleared } = get(); if (cleared) set({ project: cleared, cleared: null }) },
    clearAllData: () => { draft.set(null); for (const k of ['briefready.ai', 'briefready.expect']) storage.removeItem(k); set({ project: null, cleared: null, storageError: null }); useBrief.persist.clearStorage() },

    correctRequirement: (id, change) => edit(p => {
      // "ASAP" and "cheap" are not a date or an amount, so nobody can confirm them as they are.
      const now = p.requirements.find(r => r.id === id)
      if (!now || (change.status === 'confirmed' && needsValue(now))) return p
      // A missing decision never keeps a quote.
      const patch: Partial<Requirement> = change.status === 'missing' ? { ...change, quote: null, messageId: null, start: null, end: null } : change
      const next = patchReq({ ...p, corrections: { ...p.corrections, [id]: { ...p.corrections[id], needsReview: false, ...patch, detectedBy: 'user' } }, staleIds: p.staleIds.filter(x => x !== id) }, id, { needsReview: false, ...patch, detectedBy: 'user' })
      return log(settle(next), { type: 'corrected', text: `You corrected “${next.requirements.find(r => r.id === id)?.title}”`, requirementId: id })
    }),
    undoCorrection: id => edit(p => {
      const { [id]: _drop, ...corrections } = p.corrections
      return log(reanalyse({ ...p, corrections }).project, { type: 'corrected', text: `You undid your change to “${p.requirements.find(r => r.id === id)?.title}”`, requirementId: id })
    }),
    removeRequirement: id => edit(p => log(settle({ ...endConflicts(p, id), removedIds: [...p.removedIds, id], staleIds: p.staleIds.filter(x => x !== id) }), { type: 'corrected', text: `You removed “${p.requirements.find(r => r.id === id)?.title}”`, requirementId: id })),
    addFromWords: (messageId, start, end) => edit(p => {
      const quote = p.messages.find(m => m.id === messageId)?.text.slice(start, end), id = `picked:${messageId}:${start}`
      if (!quote?.trim() || p.requirements.some(r => r.id === id)) return p
      const r: Requirement = { id, title: quote[0].toUpperCase() + quote.slice(1), category: 'feature', status: 'unclear', description: quote, quote, messageId, start, end, clarificationQuestion: `What exactly do you need here: “${quote.length > 140 ? `${quote.slice(0, 137)}…` : quote}”?`, priority: 'important', relatedIds: [], detectedBy: 'user', needsReview: true }
      return log(settle({ ...p, removedIds: p.removedIds.filter(x => x !== id), requirements: [...p.requirements, r] }), { type: 'corrected', text: `You added “${r.title}” from the client’s words`, requirementId: id })
    }),
    takeBack: (before, after) => { if (get().project !== after) return false; set({ project: before }); return true },
    resolveContradiction: (id, choose) => edit(p => {
      const later = p.alternatives[id]
      const target = id.startsWith('later:') ? p.requirements.find(r => later && id === `later:${r.id}:${later.id}`) : undefined
      let next: Project = { ...p, contradictions: p.contradictions.map(c => (c.id === id ? { ...c, state: 'resolved' as const } : c)) }
      if (later && target && choose === 'later') {
        const { id: _drop, ...patch } = { ...later, needsReview: false }
        const { [target.id]: _old, ...corrections } = next.corrections
        next = patchReq({ ...next, corrections, overrides: { ...next.overrides, [target.id]: { patch, afterOrder: lastOrder(p), basis: 'client_reply' } } }, target.id, patch)
        next = dropOlder(next, { ...target, ...patch, id: target.id })
      } else if (!target && pageList(p, id)) {
        // "5 pages: home, about, contact". The names are right either way, so only the number is settled here.
        const { count, names, list, wanted } = pageList(p, id)!
        const fix = (r: Requirement, patch: Partial<Requirement>) => { next = patchReq({ ...next, corrections: { ...next.corrections, [r.id]: { ...next.corrections[r.id], ...patch } } }, r.id, patch) }
        if (choose === 'later') { if (count) fix(count, { title: `Page count: ${names.length} pages`, quote: list.quote, messageId: list.messageId, start: list.start, end: list.end, description: `${names.length} pages`, detectedBy: 'user', status: 'confirmed', needsReview: false }) }
        else if (wanted > names.length) next = { ...next, questions: [...next.questions, { id: uid('own:q'), requirementId: '', text: `You asked for ${wanted} pages and named ${names.length}. Which other pages do you need?`, type: 'text', priority: 'important', order: Math.max(-1, ...next.questions.map(q => q.order)) + 1, state: 'open' }] }
        else for (const r of names) fix(r, { status: 'unclear', needsReview: true, clarificationQuestion: `You asked for ${wanted} pages and named ${names.length}. Which ${wanted} do you need first?` })
      } else if (!target) {
        // Two statements in the client's own words. The one not chosen no longer counts as confirmed.
        const c = p.contradictions.find(x => x.id === id)
        const lost = c && (choose === 'later' ? c.evidenceA : c.evidenceB)
        const at = (e: typeof lost) => e ? p.requirements.filter(r => r.messageId === e.messageId && r.start! < e.end && r.end! > e.start) : []
        const hit = at(lost), won = at(c && (choose === 'later' ? c.evidenceB : c.evidenceA))
        // "15 March, actually no, ASAP": the date was only in doubt because of the other one.
        if (won.length === 1 && VALUE.has(won[0].category) && won[0].needsReview && won[0].status === 'unclear' && !needsValue(won[0])) next = patchReq({ ...next, corrections: { ...next.corrections, [won[0].id]: { ...next.corrections[won[0].id], status: 'confirmed', needsReview: false } } }, won[0].id, { status: 'confirmed', needsReview: false })
        if (hit.length === 1) next = { ...next, removedIds: [...next.removedIds, hit[0].id] }
        else for (const r of hit) next = patchReq({ ...next, corrections: { ...next.corrections, [r.id]: { ...next.corrections[r.id], status: 'unclear', needsReview: true } } }, r.id, { status: 'unclear', needsReview: true })
      } else next = { ...next, overrides: { ...next.overrides, [target.id]: { patch: next.overrides[target.id]?.patch ?? {}, afterOrder: lastOrder(p), basis: next.overrides[target.id]?.basis ?? 'client_reply' } } }
      return log(settle(next), { type: 'resolved', text: `You settled a contradiction${target ? ` about “${target.title}”` : ''}. The ${choose} statement was used.`, requirementId: target?.id })
    }),

    addReply: text => {
      // The reply text from a check-in repeats our questions. Its answers go to those questions, and only the rest is a new message.
      const { answers, rest } = answersIn(text, get().project?.questions ?? [])
      const given = answers.filter(({ q, answer }) => usable(q, answer.replace(/^Something else: /, '')))
      if (given.length) {
        get().importClientAnswers(given.map(({ q, answer }) => ({ questionId: q.id, answer })))
        if (rest) get().addReply(rest)
        return
      }
      edit(p => {
      if (!text.trim()) return p
      const [added, m] = addMessage(p, 'reply', text, answers.length ? answers.map(a => a.part) : undefined)
      const { project, notes } = reanalyse(added)
      const next = log(project, { type: 'reply', text: `${messageLabel(m.id, added.messages)} logged`, messageId: m.id }, ...notes)
      const settled = notes.filter(n => n.type === 'resolved')
      return settled.length ? withVersion(next, `${messageLabel(m.id, added.messages)}: ${settled.length} point${settled.length > 1 ? 's' : ''} settled`) : next
      })
    },
    importClientAnswers: answers => edit(p => {
      const given = answers.flatMap(a => { const q = p.questions.find(x => x.id === a.questionId), answer = a.answer.trim().replace(/^Something else: /, ''); return q && usable(q, answer) ? [{ q, answer }] : [] })
      if (!given.length) return p
      let text = ''
      const spots = given.map(({ q, answer }) => { text += `${text ? '\n\n' : ''}${q.text}\n`; const start = text.length; text += answer; return { q, answer, start, end: text.length } })
      const [added, m] = addMessage(p, 'reply', text, given.map(({ q, answer }) => ourPart(q, answer)))
      let next = added
      const notes: Note[] = [{ type: 'reply', text: `${messageLabel(m.id, added.messages)} imported from the client’s check-in`, messageId: m.id }]
      for (const { q, answer, start, end } of spots) {
        next = { ...next, questions: next.questions.map(x => (x.id === q.id ? { ...x, state: 'answered', answer } : x)) }
        const r = next.requirements.find(x => x.id === q.requirementId)
        if (!r || q.id.startsWith('dep:') || r.status === 'confirmed') continue
        const kept = q.type === 'yes_no' && !!r.quote && VALUE.has(r.category)
        if (kept && normal(answer) === 'no') {
          // "No, that is not the delivery date" settles nothing, so the real question is asked.
          const ask = NEXT[r.category] ?? `What is right instead of “${r.quote}”?`
          const gone: Partial<Requirement> = { status: 'missing', quote: null, messageId: null, start: null, end: null, needsReview: false, clarificationQuestion: ask }
          next = patchReq({ ...next, overrides: { ...next.overrides, [r.id]: { patch: gone, afterOrder: m.order, basis: 'client_answer' } } }, r.id, gone)
          next = { ...next, questions: [...next.questions.filter(x => x.id !== `next:${r.id}`), { id: `next:${r.id}`, requirementId: r.id, text: ask, type: r.category === 'deadline' ? 'date' : r.category === 'budget' ? 'number' : 'text', priority: r.priority, order: q.order, state: 'open' }] }
          notes.push({ type: 'resolved', text: `The client said “${r.quote}” is not the ${r.title.toLowerCase()}`, requirementId: r.id, messageId: m.id })
          continue
        }
        if (kept && normal(answer) === 'yes') {
          next = dropOlder(next, r)
          const yes: Partial<Requirement> = { status: 'confirmed', needsReview: false }
          next = patchReq({ ...next, overrides: { ...next.overrides, [r.id]: { patch: yes, afterOrder: m.order, basis: 'client_answer' } } }, r.id, yes)
          notes.push({ type: 'resolved', text: `The client confirmed “${r.quote}” as the ${r.title.toLowerCase()}`, requirementId: r.id, messageId: m.id })
          continue
        }
        next = dropOlder(next, r)
        const patch: Partial<Requirement> = { status: 'confirmed', quote: answer, description: answer, messageId: m.id, start, end, needsReview: false, ...(q.type === 'yes_no' && answer === 'No' && r.quote && ['constraint', 'deliverable'].includes(r.category) ? { category: 'exclusion' } : {}) }
        next = patchReq({ ...next, overrides: { ...next.overrides, [r.id]: { patch, afterOrder: m.order, basis: 'client_answer' } } }, r.id, patch)
        notes.push({ type: 'resolved', text: `${messageLabel(m.id, added.messages)} settled “${r.title}”: “${answer}”`, requirementId: r.id, messageId: m.id })
      }
      return withVersion(log(settle(next), ...notes), `Client check-in: ${spots.length} answer${spots.length > 1 ? 's' : ''}`)
    }),
    editMessageSource: (messageId, text) => edit(p => {
      const m = p.messages.find(x => x.id === messageId)
      if (!m || !text.trim() || m.text === text) return p
      const messages = p.messages.map(x => (x.id === messageId ? { ...x, text } : x))
      const flagged: Project = { ...refit({ ...p, messages }, messageId), sourceEdits: [...p.sourceEdits, { messageId, previousText: m.text, at: now() }] }
      const { project, notes } = m.kind === 'change_request' ? { project: settle(flagged), notes: [] } : reanalyse(flagged)
      const n = flagged.staleIds.length - p.staleIds.length
      return log(project, { type: 'source_edit', text: `${messageLabel(messageId, messages)} was edited. ${n ? `${n} item${n > 1 ? 's need' : ' needs'} checking.` : 'No quoted wording was lost.'}`, messageId }, ...notes)
    }),

    answerQuestion: (id, answer) => edit(p => ({ ...p, questions: p.questions.map(q => (q.id === id ? { ...q, answer, state: 'answered' } : q)) })),
    editQuestion: (id, text) => edit(p => (text.trim() ? { ...p, questions: p.questions.map(q => (q.id === id ? { ...q, text: text.trim() } : q)) } : p)),
    moveQuestion: (id, by) => edit(p => {
      const q = p.questions.find(x => x.id === id); if (!q) return p
      const group = p.questions.filter(x => x.state === 'open' && x.priority === q.priority).sort((a, b) => a.order - b.order)
      const other = group[group.indexOf(q) + by]
      if (!other) return p
      return { ...p, questions: p.questions.map(x => (x.id === q.id ? { ...x, order: other.order } : x.id === other.id ? { ...x, order: q.order } : x)) }
    }),
    removeQuestion: id => edit(p => ({ ...p, questions: p.questions.map(q => (q.id === id ? { ...q, state: 'removed' } : q)) })),
    addQuestion: (text, o) => edit(p => {
      if (!text.trim() || p.questions.some(q => q.state === 'open' && normal(q.text) === normal(text))) return p
      return { ...p, questions: [...p.questions.filter(q => q.id !== o?.id), { id: o?.id ?? uid('own:q'), requirementId: o?.requirementId ?? '', text: text.trim(), type: 'text', priority: o?.priority ?? 'important', order: Math.max(-1, ...p.questions.map(q => q.order)) + 1, state: 'open' }] }
    }),

    recordAnswer: (requirementId, who, answer) => edit(p => {
      const old: Decision = p.decisions.find(d => d.requirementId === requirementId) ?? { requirementId, match: 'awaiting', approvedBy: [], history: [] }
      const d: Decision = { ...old, [who === 'client' ? 'clientAnswer' : 'freelancerAnswer']: answer, approvedBy: [], finalWording: undefined, history: [...old.history, entry(`${who} answered`)] }
      d.match = matchOf(d)
      if (d.match === 'matching') d.finalWording = d.clientAnswer
      return { ...p, decisions: [...p.decisions.filter(x => x.requirementId !== requirementId), d] }
    }),
    setFinalWording: (requirementId, wording) => edit(p => ({ ...p, decisions: p.decisions.map(d => (d.requirementId === requirementId ? { ...d, finalWording: wording.trim() || undefined, approvedBy: [], history: [...d.history, entry('wording proposed', wording.trim())] } : d)) })),
    approveDecision: (requirementId, who) => edit(p => {
      const d = p.decisions.find(x => x.requirementId === requirementId)
      if (!d?.finalWording || d.approvedBy.includes(who)) return p
      const done: Decision = { ...d, approvedBy: [...d.approvedBy, who], history: [...d.history, entry(`${who} approved`, d.finalWording)] }
      const next: Project = { ...p, decisions: p.decisions.map(x => (x === d ? done : x)) }
      if (done.approvedBy.length < 2) return next
      const r = p.requirements.find(x => x.id === requirementId)
      if (!r) return next
      // Something the client already asked for keeps its quote. The agreed wording is added to it.
      const patch: Partial<Requirement> = { status: 'confirmed', description: d.finalWording, needsReview: false, ...(r.status === 'confirmed' ? {} : { quote: null, messageId: null, start: null, end: null }) }
      const check: ChecklistItem = { id: `own:agreed:${r.id}`, requirementId: '', group: 'acceptance', text: `${r.title} works as agreed: ${d.finalWording}`, proposed: true, done: false }
      const { [r.id]: _drop, ...corrections } = p.corrections
      const approved = patchReq({ ...next, checklist: [...next.checklist.filter(i => i.id !== check.id), check], corrections, staleIds: p.staleIds.filter(x => x !== r.id), overrides: { ...p.overrides, [r.id]: { patch, afterOrder: lastOrder(p), basis: 'approved' } } }, r.id, patch)
      return withVersion(log(settle(approved), { type: 'approved', text: `Both sides approved “${r.title}”: ${d.finalWording}`, requirementId }), `${r.title} approved`)
    }),

    setLook: parts => edit(p => {
      const isLook = (id: string) => id.startsWith('look:')
      const overrides = Object.fromEntries(Object.entries(p.overrides).filter(([id, o]) => !isLook(id) && o.patch.description !== LOOK_DONE))
      const afterOrder = lastOrder(p)
      const look = parts.map((x): Requirement => ({ id: `look:${x.aspect}`, title: x.aspect[0].toUpperCase() + x.aspect.slice(1), category: 'design', status: 'confirmed', description: x.value, quote: null, messageId: null, start: null, end: null, clarificationQuestion: null, priority: 'later', relatedIds: [], detectedBy: 'user', needsReview: false }))
      for (const r of look) overrides[r.id] = { patch: {}, afterOrder, basis: 'approved' }
      // Words like "modern" are settled once the main parts of the look are approved.
      if (['colours', 'typography', 'layout'].every(a => parts.some(x => x.aspect === a)))
        for (const r of p.requirements) if (r.category === 'design' && !isLook(r.id) && r.status !== 'confirmed') overrides[r.id] = { patch: { status: 'confirmed', description: LOOK_DONE, needsReview: false }, afterOrder, basis: 'approved' }
      return reanalyse({ ...p, overrides, requirements: [...p.requirements.filter(r => !isLook(r.id)), ...look] }).project
    }),

    editBriefText: (key, text) => edit(p => ({ ...p, edits: { ...p.edits, [key]: text } })),
    resetBriefText: key => edit(p => { const { [key]: _drop, ...edits } = p.edits; return { ...p, edits } }),
    addManualItem: (section, text) => edit(p => (text.trim() ? { ...p, manualItems: [...p.manualItems, { id: uid('own'), section, text: text.trim() }] } : p)),
    removeManualItem: id => edit(p => ({ ...p, manualItems: p.manualItems.filter(i => i.id !== id) })),

    toggleChecklist: id => edit(p => ({ ...p, checklist: p.checklist.map(i => (i.id === id && !i.proposed ? { ...i, done: !i.done } : i)) })),
    editChecklist: (id, text) => edit(p => (text.trim() ? { ...p, checklist: p.checklist.map(i => (i.id === id ? { ...i, text: text.trim() } : i)) } : p)),
    approveChecklist: id => edit(p => ({ ...p, checklist: p.checklist.map(i => (i.id === id ? { ...i, proposed: false } : i)) })),
    addChecklist: (group, text) => edit(p => (text.trim() ? { ...p, checklist: [...p.checklist, { id: uid('own:c'), requirementId: '', group, text: text.trim(), proposed: false, done: false }] } : p)),
    removeChecklist: id => edit(p => ({ ...p, checklist: p.checklist.filter(i => i.id !== id) })),

    agreeScope: () => edit(p => {
      const v = withVersion(p, p.agreed ? 'Updated scope agreed' : 'Scope agreed')
      return log({ ...v, agreed: { at: now(), version: v.versions.at(-1)!.number, requirements: structuredClone(p.requirements) } }, { type: 'agreed', text: `Scope agreed as version ${v.versions.at(-1)!.number}` })
    }),
    checkScopeChange: text => edit(p => {
      if (!p.agreed || !text.trim()) return p
      const [added, m] = addMessage(p, 'change_request', text)
      const changes = compareScope(m, analyze([m], { projectType: p.projectType }).requirements, p.agreed.requirements)
      return log({ ...added, scopeChanges: [...added.scopeChanges, ...changes] }, { type: 'scope', text: `${messageLabel(m.id, added.messages)} compared with the agreed scope`, messageId: m.id })
    }),
    setScopeChange: (id, state) => edit(p => {
      const c = p.scopeChanges.find(x => x.id === id)
      if (!c || c.state === 'accepted' || c.state === state) return p
      let next: Project = { ...p, scopeChanges: p.scopeChanges.map(x => (x === c ? { ...c, state } : x)) }
      if (state === 'accepted') {
        const o = c.originalRequirementId
        const order = p.messages.find(m => m.id === c.newEvidence.messageId)?.order ?? lastOrder(p)
        if (c.type === 'removed' && o) next = { ...next, removedIds: [...next.removedIds, o], requirements: [...next.requirements, c.requirement] }
        else if (c.type === 'reversed_exclusion' && o) next = { ...next, removedIds: [...next.removedIds, o], requirements: [...next.requirements, c.requirement] }
        else if (['modified', 'needs_clarification', 'new'].includes(c.type) && o) {
          const { id: _drop, ...patch } = c.requirement
          const { [o]: _old, ...corrections } = next.corrections
          next = patchReq({ ...next, corrections, overrides: { ...next.overrides, [o]: { patch, afterOrder: order, basis: 'scope_change' } } }, o, patch)
        } else if (c.type !== 'included' && !next.requirements.some(r => repeats(r, c.requirement))) next = { ...next, requirements: [...next.requirements, c.requirement] }
        next = withVersion(settle(refit(next)), `Draft: ${c.requirement.title}`)
      }
      return log(next, { type: 'scope', text: `“${c.requirement.title}” ${{ accepted: 'added to the draft', rejected: 'rejected', discuss: 'marked for discussion', deferred: 'deferred', pending: 'reopened' }[state]}` })
    }),

    setDependency: (requirementId, node, state) => {
      edit(p => ({ ...p, dependencies: { ...p.dependencies, [`${requirementId}:${node.key}`]: state } }))
      const id = `dep:${requirementId}:${node.key}`
      const q = get().project?.questions.find(x => x.id === id)
      if (q?.state === 'answered') return
      if (state === 'not_required') { if (q) get().removeQuestion(id) }
      else { if (q) edit(p => ({ ...p, questions: p.questions.filter(x => x.id !== id) })); get().addQuestion(node.question, { id, requirementId, priority: state === 'later' ? 'later' : node.priority }) }
    },
    saveVersion: label => edit(p => withVersion(p, label.trim() || 'Saved draft', true)),
    restoreVersion: number => edit(p => {
      const v = p.versions.find(x => x.number === number); if (!v) return p
      const { messageIds, ...draft } = structuredClone(v.snapshot)
      // A change counts as accepted only when the restored draft really has it. Otherwise it can be decided again.
      const has = (c: Project['scopeChanges'][number]) => draft.requirements.some(r => r.messageId === c.newEvidence.messageId && r.start === c.newEvidence.start)
      const scopeChanges = p.scopeChanges.map(c => (has(c) ? { ...c, state: 'accepted' as const } : c.state === 'accepted' ? { ...c, state: 'pending' as const } : c))
      const back = { ...p, ...draft, scopeChanges, archivedMessageIds: p.messages.filter(m => m.kind !== 'change_request' && !messageIds.includes(m.id)).map(m => m.id) }
      // The client's text may have been corrected since that version was saved.
      return withVersion(log(settle(refit(back)), { type: 'restored', text: `Version ${number} restored as a draft. Every message is still in the history.` }), `Restored from version ${number}`)
    }),
  }
}, { name: NAME, version: 2, storage: createJSONStorage(() => storage),
  migrate: (saved) => { const s = saved as Pick<StoreState, 'project' | 'cleared'>; return { ...s, project: s.project && withOurWords(s.project), cleared: s.cleared && withOurWords(s.cleared) } as StoreState }, partialize: s => ({ project: s.project, cleared: s.cleared }) as StoreState }))

/** Keeps pages that are open in other tabs up to date with this project. */
export const syncTabs = () => window.addEventListener('storage', e => {
  if (e.key !== NAME) return
  if (e.newValue) void useBrief.persist.rehydrate()
  else useBrief.setState({ project: null, cleared: null })
})
/** The next page reads the project from this browser. False when the browser refused to save it. */
export const isSaved = () => { const p = useBrief.getState().project; return !!p && !!storage.getItem(NAME)?.toString().includes(p.id) }

/** Text on the Start page that was not analysed yet. It is gone when the tab closes. */
export const draft = {
  get: () => { try { return sessionStorage.getItem(DRAFT) } catch { return null } },
  set: (text: string | null) => { try { if (text) sessionStorage.setItem(DRAFT, text); else sessionStorage.removeItem(DRAFT) } catch { /* then it is not kept */ } },
}

export { openQuestions } from './logic/reconcile'
export { readiness, WEIGHT } from './logic/readiness'
export { messageLabel } from './logic/evidence'
