import { analyze, findVague, isDomain, otherScript, unread, verifyEvidence } from "@briefready/nlp-engine";
import type { AnalysisResult, Message, ProjectType } from "@briefready/types";

export { isDomain, otherScript, unread, verifyEvidence };

export const TO_BE_CONFIRMED = "To be confirmed";

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: "Website", mobile_app: "Mobile app", graphic_design: "Graphic design", video_editing: "Video editing",
  content_writing: "Content writing", photography: "Photography", social_media: "Social media", other: "Other",
  urban_planning: "Urban planning and smart cities", infrastructure: "Roads, bridges, metro and infrastructure", construction: "Building construction and real estate",
  energy_water: "Water, power and renewable energy", manufacturing: "Factory setup and manufacturing", healthcare: "Hospital and healthcare", public_service: "Government and public services",
  marketing: "Marketing and brand campaigns", product_launch: "New product launch", enterprise_software: "Company software (ERP, CRM)", data_ai: "Data, dashboards and AI",
  cybersecurity: "Cybersecurity and compliance", hr_training: "HR, hiring and training", process_change: "Process improvement and change", office_setup: "Office setup or relocation",
  supply_chain: "Supply chain and purchasing", strategy_research: "Market research and strategy",
  architecture_interior: "Architecture and interior design", events: "Events and conferences", education: "Education and course creation", social_impact: "Research, NGO and social impact",
};
/** The order and the headings of the type list on the screens. */
export const PROJECT_TYPE_GROUPS: [string, ProjectType[]][] = [
  ["Digital and creative", ["website", "mobile_app", "graphic_design", "video_editing", "content_writing", "photography", "social_media"]],
  ["Big projects that take years", ["urban_planning", "infrastructure", "construction", "energy_water", "manufacturing", "healthcare", "public_service"]],
  ["Company projects", ["marketing", "product_launch", "enterprise_software", "data_ai", "cybersecurity", "hr_training", "process_change", "office_setup", "supply_chain", "strategy_research"]],
  ["More projects", ["architecture_interior", "events", "education", "social_impact", "other"]],
];
/** Who does the work: one freelancer, or a team for the larger kinds of project. */
export const workerName = (type: ProjectType) => (isDomain(type) ? "Project team" : "Freelancer");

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
  { id: "urban_planning", label: "City plan", projectType: "urban_planning",
    text: "We need a master plan for a 500 acre smart township near Pune. Include cycle lanes, parks, drainage and affordable housing. The first phase must be ready in 3 years. No heavy industry. We will share the land survey." },
  { id: "marketing", label: "Marketing campaign", projectType: "marketing",
    text: "Plan a marketing campaign for our new fruit juice. We want Instagram ads, billboards and college events. Start on 1 March 2027. It should look trendy. Budget is Rs 12 lakh." },
  { id: "enterprise_software", label: "Company ERP", projectType: "enterprise_software",
    text: "Roll out an ERP for 300 employees in 4 offices. We need finance, payroll and inventory modules. It must connect to Tally. Do not change our current website. Need it ASAP." },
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
