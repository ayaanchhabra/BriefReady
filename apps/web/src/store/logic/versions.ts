import type { Requirement } from '@briefready/shared'
import type { Draft, Project, Snapshot } from './types'

const KEYS: (keyof Draft)[] = ['projectType', 'requirements', 'questions', 'ambiguities', 'contradictions', 'decisions', 'checklist', 'overrides', 'corrections', 'aliases', 'removedIds', 'staleIds', 'edits', 'manualItems', 'dependencies', 'alternatives']
export function snapshotOf(p: Project): Snapshot {
  const s = Object.fromEntries(KEYS.map(k => [k, p[k]])) as unknown as Draft
  return structuredClone({ ...s, mode: p.mode, messageIds: p.messages.filter(m => !p.archivedMessageIds.includes(m.id)).map(m => m.id) })
}
export interface Diff { added: Requirement[]; removed: Requirement[]; modified: { before: Requirement; after: Requirement }[]; manual: string[] }
export function compareVersions(a: Snapshot, b: Snapshot): Diff {
  const A = new Map(a.requirements.map(r => [r.id, r])), B = new Map(b.requirements.map(r => [r.id, r]))
  const same = (x: Requirement, y: Requirement) => x.status === y.status && x.quote === y.quote && x.description === y.description && x.title === y.title && a.edits[x.id] === b.edits[y.id]
  const own = new Set(a.manualItems.map(i => i.text))
  return {
    added: b.requirements.filter(r => !A.has(r.id)),
    removed: a.requirements.filter(r => !B.has(r.id)),
    modified: b.requirements.flatMap(r => { const x = A.get(r.id); return x && !same(x, r) ? [{ before: x, after: r }] : [] }),
    manual: b.manualItems.filter(i => !own.has(i.text)).map(i => i.text),
  }
}
