import type { DeepResult } from '@briefready/nlp-engine'
import type { AnalysisResult, ChecklistItem, Contradiction, Decision, Evidence, Message, ProjectType, Question, Ambiguity, Requirement, ScopeChange, Version } from '@briefready/shared'

/** The function Person A's engine provides. */
export type Analyze = (messages: Message[], options?: { projectType?: ProjectType }) => AnalysisResult
export type Party = Decision['approvedBy'][number]

export type SectionKey =
  | 'title' | 'objective' | 'scope' | 'deliverables' | 'functionality' | 'client' | 'freelancer' | 'constraints'
  | 'deadline' | 'budget' | 'exclusions' | 'design' | 'acceptance' | 'pending' | 'questions'

export interface ManualItem { id: string; section: SectionKey; text: string }

/** Agreed wording that replaces what the engine found. Ignored for messages newer than `afterOrder`. */
export interface Override { patch: Partial<Requirement>; afterOrder: number; basis: 'approved' | 'client_answer' | 'client_reply' | 'scope_change' }

export interface HistoryEvent {
  id: string; at: string; text: string
  type: 'started' | 'reply' | 'resolved' | 'conflict' | 'approved' | 'corrected' | 'agreed' | 'scope' | 'source_edit' | 'restored' | 'deep_check'
  requirementId?: string; messageId?: string
}
export interface AcceptedChange extends ScopeChange { requirement: Requirement; reason: string }
export type NodeState = 'required' | 'not_required' | 'later' | 'unsure'

/** Everything that a version snapshot remembers. */
export interface Draft {
  projectType: ProjectType
  requirements: Requirement[]
  questions: Question[]
  ambiguities: Ambiguity[]
  contradictions: Contradiction[]
  decisions: Decision[]
  checklist: ChecklistItem[]
  overrides: Record<string, Override>
  corrections: Record<string, Partial<Requirement>>
  aliases: Record<string, string>
  removedIds: string[]
  staleIds: string[]
  edits: Record<string, string>
  manualItems: ManualItem[]
  dependencies: Record<string, NodeState>
  /** Later statements that disagree with something already confirmed, by contradiction id. */
  alternatives: Record<string, Requirement>
}
export interface Snapshot extends Draft { mode: AnalysisResult['mode']; messageIds: string[] }
/** The shared Version, with a snapshot that also remembers edits, approvals and checklists. */
export interface SavedVersion extends Version { snapshot: Snapshot; /** Named by the user, so it is kept longer. */ saved?: boolean }
export interface Agreed { at: string; version: number; requirements: Requirement[] }
export interface Project extends Draft {
  id: string
  createdAt: string
  mode: AnalysisResult['mode']
  messages: Message[]
  /** Messages kept for the record but no longer analysed, because an older version was restored. */
  archivedMessageIds: string[]
  sourceEdits: { messageId: string; previousText: string; at: string }[]
  scopeChanges: AcceptedChange[]
  versions: SavedVersion[]
  history: HistoryEvent[]
  agreed: Agreed | null
  /** The last Deep Check and the messages it read. */
  deep?: { result: DeepResult; messageIds: string[] }
}
export type { Evidence }
