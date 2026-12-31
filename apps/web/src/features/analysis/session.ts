import type { AnalysisResult, Message, ProjectType } from "@briefready/shared";

const KEY = "briefready.session";

export interface AnalysisSession {
  messages: Message[];
  result: AnalysisResult;
  projectTypeOverride?: ProjectType;
  sampleId?: string;
  deepCheckNotice?: string | null;
}

export function saveSession(session: AnalysisSession) {
  sessionStorage.setItem(KEY, JSON.stringify(session));
}

export function loadSession(): AnalysisSession | null {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AnalysisSession;
  } catch {
    return null;
  }
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
}
