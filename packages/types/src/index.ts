export type Status = "confirmed" | "unclear" | "missing";
export type DetectedBy = "rules" | "classifier" | "llm" | "user";
export type ProjectType = "website" | "mobile_app" | "graphic_design" | "video_editing"
  | "content_writing" | "photography" | "social_media" | "other" | ProjectDomain;
/** Larger projects, run by a team and not by one freelancer. */
export type ProjectDomain =
  | "urban_planning" | "infrastructure" | "construction" | "energy_water" | "manufacturing" | "healthcare" | "public_service"
  | "marketing" | "product_launch" | "enterprise_software" | "data_ai" | "cybersecurity" | "hr_training" | "process_change"
  | "office_setup" | "supply_chain" | "strategy_research"
  | "architecture_interior" | "events" | "education" | "social_impact";
export type Priority = "dealbreaker" | "important" | "later";

export interface Message { id: string; kind: "original" | "reply" | "change_request"; order: number; text: string; createdAt: string;
  /** Parts of the text that we wrote ourselves: our questions, and the choices we offered. They are never read as the client's words. */
  ours?: string[]; }
export interface Evidence { messageId: string; start: number; end: number; quote: string; }

export interface Requirement {
  id: string; title: string; category: string; status: Status; description: string;
  quote: string | null; messageId: string | null; start: number | null; end: number | null;
  clarificationQuestion: string | null; priority: Priority; relatedIds: string[];
  detectedBy: DetectedBy; confidence?: number; needsReview: boolean;
  /** The other places where the client said the same thing again. */
  also?: Evidence[];
}
export interface Question {
  id: string; requirementId: string; text: string;
  type: "single" | "yes_no" | "date" | "number" | "dropdown" | "text";
  options?: string[]; priority: Priority; order: number; answer?: string;
  state: "open" | "answered" | "removed";
}
export interface Ambiguity {
  requirementId: string; phrase: string; reason: string; interpretations: string[];
  consequences: string[]; relatedDecisions: string[]; questions: string[];
}
export interface Contradiction { id: string; evidenceA: Evidence; evidenceB: Evidence; explanation: string; state: "open" | "resolved"; }
export interface HistoryEntry { at: string; action: string; note?: string; }
export interface Decision {
  requirementId: string; freelancerAnswer?: string; clientAnswer?: string;
  match: "matching" | "conflicting" | "awaiting" | "unresolved"; finalWording?: string;
  approvedBy: ("freelancer" | "client")[]; evidenceMessageId?: string; history: HistoryEntry[];
}
export interface ChecklistItem {
  id: string; requirementId: string; group: "freelancer" | "client" | "clarification" | "acceptance";
  text: string; proposed: boolean; done: boolean;
}
export interface ScopeChange {
  id: string; type: "included" | "new" | "modified" | "removed" | "reversed_exclusion" | "needs_clarification";
  originalRequirementId?: string; newEvidence: Evidence; affectedIds: string[];
  state: "pending" | "accepted" | "rejected" | "discuss" | "deferred";
}
export interface AnalysisResult {
  projectType: ProjectType; mode: "quick" | "deep" | "hybrid" | "sample";
  requirements: Requirement[]; ambiguities: Ambiguity[]; questions: Question[]; contradictions: Contradiction[];
}
export interface Version { number: number; label: string; createdAt: string; snapshot: AnalysisResult; }
