import { analyze, findVague, verifyEvidence } from "@briefready/nlp-engine";
import type { AnalysisResult, Message, ProjectType } from "@briefready/types";

export { verifyEvidence };

export const TO_BE_CONFIRMED = "To be confirmed";

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: "Website", mobile_app: "Mobile app", graphic_design: "Graphic design", video_editing: "Video editing",
  content_writing: "Content writing", photography: "Photography", social_media: "Social media", other: "Other",
};

export interface SampleRequest { id: string; label: string; projectType: ProjectType; text: string; }
export const SAMPLE_REQUESTS: SampleRequest[] = [
  { id: "website", label: "Bakery website", projectType: "website",
    text: "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP." },
  { id: "mobile_app", label: "Fitness app", projectType: "mobile_app",
    text: "I want a simple fitness app for Android with login and a booking feature. No online payments at launch. Maybe chat later." },
  { id: "graphic_design", label: "Cafe logo", projectType: "graphic_design",
    text: "Design a logo for my cafe. It should look professional. I need two concepts and the final files in PNG and SVG." },
  { id: "video_editing", label: "Event video", projectType: "video_editing",
    text: "Edit a 60 second vertical video from our college event. We will share the footage. No subtitles. Need it quickly." },
  { id: "content_writing", label: "Blog articles", projectType: "content_writing",
    text: "Write 4 blog articles of 800 words each for our travel company. Keep the tone professional. Our budget is Rs 8000." },
];

export interface VagueTerm { phrase: string; reason: string; question: string; }
export interface VagueMatch { start: number; end: number; term: VagueTerm; }

/** Vague words in the text, in order and never overlapping. */
export function findVagueMatches(text: string): VagueMatch[] {
  let last = 0;
  return findVague(text)
    .sort((a, b) => a.start - b.start || b.end - a.end)
    .filter((m) => m.start >= last && (last = m.end))
    .map((m) => ({ start: m.start, end: m.end, term: { phrase: m.phrase, reason: m.entry.reason, question: m.entry.question } }));
}

/** Quick Check for the screens. Runs in the browser and never uses the network. */
export function previewAnalyze(
  messages: Message[],
  options: { projectType?: ProjectType; sampleId?: string; mode?: AnalysisResult["mode"] } = {},
): AnalysisResult {
  return { ...analyze(messages, { projectType: options.projectType }), mode: options.mode ?? "quick" };
}
