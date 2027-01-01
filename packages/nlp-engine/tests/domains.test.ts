import type { ProjectType } from "@briefready/types";
import { expect, test } from "vitest";
import { analyze, isDomain } from "../src";
import { DOMAINS, DOMAIN_TYPES } from "../src/domains";

const run = (text: string, projectType?: ProjectType) => {
  const result = analyze([{ id: "m1", kind: "original", order: 0, text, createdAt: "2027-01-01T09:00:00Z" }], { projectType });
  for (const r of result.requirements) if (r.quote !== null) expect(text.slice(r.start!, r.end!)).toBe(r.quote);
  return result;
};
const confirmed = (text: string) => run(text).requirements.filter((r) => r.status === "confirmed").map((r) => r.category + ": " + r.quote);
const unclear = (text: string) => run(text).requirements.filter((r) => r.status === "unclear").map((r) => r.category + ": " + r.quote);

test.each([
  ["urban_planning", "Hi, our municipal council wants to redesign the old market area of the city. We need an urban plan with wider roads, footpaths, multi-level parking and better drainage. Around 40,000 residents. Should be done in phases by 2032. Budget approx 250 crore."],
  ["urban_planning", "We want to turn Nagar into a smart city with CCTV cameras, street lights and public wifi"],
  ["infrastructure", "Need a 12 km metro line with 9 stations between the airport and the city centre. Work should start next year and finish by 2031. Budget 2.5 billion dollars."],
  ["infrastructure", "village road is broken, please repair 3 km road before monsoon"],
  ["construction", "I want to build a 3 floor house on my 2400 sq ft plot in Lucknow. 4 bedrooms, parking for 2 cars, terrace garden. Budget 80 lakh to 1 crore."],
  ["construction", "We are constructing a shopping mall with 120 shops, basement parking and a food court. Construction within 30 months."],
  ["energy_water", "need 10 kw rooftop solar system for our school, with net metering. budget around 6 lakhs"],
  ["energy_water", "Village water supply project for 12 villages. Overhead tanks, pipelines and pumping station. Completed in 18 months."],
  ["manufacturing", "We plan to open a biscuit factory near Indore. Output 20 tonnes per day. 150 workers. Need packaging line and quality lab."],
  ["healthcare", "Our trust wants to open a 50 bed children's hospital in Bhopal with NICU, pharmacy and ambulance. We already have land."],
  ["public_service", "State government wants to start a citizen helpline for pension complaints in Hindi and Marathi. 2 crore people will use it."],
  ["marketing", "hi we are a skincare brand, we want a digital marketing campaign for diwali, mostly instagram ads and influencers, budget 5-7 lakh, target women 20 to 35"],
  ["product_launch", "We are launching a new electric scooter in June. Need a product launch plan with press event, test rides and dealer training."],
  ["enterprise_software", "We want to implement SAP for our 3 factories, 900 users. Finance, purchase and production modules first. Old data is in Excel."],
  ["enterprise_software", "need a CRM for my sales team of 25 people, with whatsapp integration and simple reports"],
  ["data_ai", "We have 5 years of sales data and want a demand forecasting model so that we reduce stock. Data is in Tally."],
  ["cybersecurity", "After a ransomware attack we need a security audit of our 60 servers and staff training. Must be finished within 2 months."],
  ["hr_training", "Train our 200 customer service staff. Customer service training in Hindi, online, with certificates. Not on weekends."],
  ["hr_training", "We want a hiring drive for 40 software engineers by April. Campus visits and LinkedIn posts."],
  ["process_change", "Our invoice approval takes 15 days. We want to automate our invoice approval process and bring it down to 3 days."],
  ["office_setup", "We are shifting our office to Noida. 80 people, 6 meeting rooms, pantry, wifi, CCTV. Must move by 1 April."],
  ["supply_chain", "We need a central warehouse in Nagpur with cold storage, racks and barcode scanning. 200 suppliers."],
  ["strategy_research", "Need a market research report on pet food in India before we decide to enter. Interviews with 100 pet owners. Cheap please."],
  ["architecture_interior", "interior design for my 2bhk flat, 950 sq ft, modern look, modular kitchen and wardrobes, budget 8 lakh"],
  ["events", "We want to organise a wedding for 500 guests in Jaipur on 12 and 13 February. Catering, decoration, DJ and hotel rooms."],
  ["events", "college tech fest, need event management, 3 days, hackathon and concert, sponsors pending"],
  ["education", "Want to start a coaching institute for NEET students with 8 classrooms, hostel and a library."],
  ["social_impact", "Our NGO wants to run a tree plantation drive in 30 villages with 500 volunteers. Funding is from CSR."],
  ["website", "Need a website for our hospital with doctor booking and 5 pages"],
  ["website", "I run a marketing agency and need a modern website"],
  ["mobile_app", "Build an app for our metro passengers on Android"],
  ["video_editing", "Edit a 2 minute video of our product launch event"],
  ["graphic_design", "Design a logo for my construction company"],
  ["graphic_design", "Need a brochure for our real estate project with 3 floors plan"],
  ["photography", "Need a photographer for our annual conference in Delhi"],
  ["content_writing", "Write 5 articles about smart cities"],
  ["social_media", "10 reels per month for our factory on Instagram"],
  ["website", "school website with admission form and gallery"],
])("recognises %s", (type, text) => { expect(run(text).projectType).toBe(type); });

test("reads the size, the parts, the place, the time and the money of a large project", () => {
  expect(confirmed("Our trust wants to open a 50 bed children's hospital in Bhopal with NICU and pharmacy. Finish by 2031. Budget is Rs 2.5 crore. No parking.")).toEqual([
    "size_beds: 50 bed", "deliverable: children's hospital", "location: Bhopal", "feature: NICU", "feature: pharmacy", "timeline: by 2031", "budget: Budget is Rs 2.5 crore", "exclusion: No parking"]);
});

test("does not turn background or ranges into facts", () => {
  expect(confirmed("We want to redesign the old market area. We need an urban plan.")).toEqual(["deliverable: urban plan"]);
  expect(unclear("Build a house in Pune. Budget 80 lakh to 1 crore.")).toContain("budget: Budget 80 lakh to 1 crore");
  expect(unclear("Build a hospital. The first phase must be ready in 3 years.")).toContain("timeline: in 3 years");
  expect(unclear("Website for our company. Also organise the launch event.")).toContain("deliverable: launch event");
  expect(unclear("Organise a wedding in Jaipur on 12 and 13 February.")).toContain("timeline: 13 February");
  expect(run("We sell solar panels and need a website").projectType).toBe("website");
  expect(confirmed("Build a dashboard. Data is in Excel and SAP.").filter((x) => x.includes("SAP"))).toEqual([]);
});

test("a start date is not a deadline", () => {
  expect(confirmed("Plan a marketing campaign. Start on 1 March 2027.")).toContain("start_date: on 1 March 2027");
  expect(run("Plan a marketing campaign. Start on 1 March 2027.").requirements.find((r) => r.category === "timeline")!.status).toBe("missing");
});

test("crore, lakh and million are compared as amounts", () => {
  expect(run("Build a house. Budget is 1 crore. Budget is 100 lakh.").contradictions).toEqual([]);
  expect(run("Build a house. Budget is 1 crore. Budget is 90 lakh.").contradictions).toHaveLength(1);
});

test("every large type has its own questions, with no repeats", () => {
  expect(DOMAIN_TYPES).toHaveLength(21);
  for (const type of DOMAIN_TYPES) {
    const { items } = DOMAINS[type];
    expect(isDomain(type)).toBe(true);
    expect(new Set(items.map((i) => i.key)).size, type).toBe(items.length);
    expect(new Set(items.map((i) => i.question)).size, type).toBe(items.length);
    expect(items.length, type).toBeGreaterThanOrEqual(11);
    expect(items.some((i) => i.category === "timeline") && items.some((i) => i.category === "budget"), type).toBe(true);
    expect(run("Hello there", type).questions.length, type).toBe(items.length);
  }
});

test("\"viral\" is a wish, not a target", () => {
  const text = "We want a marketing campaign for our new juice. Make it viral.";
  const { requirements } = analyze([{ id: "m1", kind: "original", order: 0, text, createdAt: "2027-01-01T00:00:00Z" }], {});
  const r = requirements.find((x) => x.category === "measure")!;
  expect([r.status, r.quote, text.slice(r.start!, r.end!)]).toEqual(["unclear", "Make it viral", "Make it viral"]);
});
