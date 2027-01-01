import type { Priority, ProjectDomain, Question } from "@briefready/types";

export interface Item { key: string; category: string; title: string; priority: Priority; mention: RegExp; question: string; type: Question["type"]; options?: string[]; also?: string[]; }
export const NEVER = /(?!)/;
export const item = (key: string, title: string, priority: Priority, mention: RegExp, question: string, type: Question["type"] | string[] = "text", category = key, also?: string[]): Item =>
  ({ key, category, title, priority, mention, question, ...(Array.isArray(type) ? { type: "single", options: type } : { type }), ...(also ? { also } : {}) });

interface Domain {
  /** Names that can only mean this kind of project, such as "master plan". */
  names: string;
  /** Things that count only when the client wants them made, such as "hospital" in "build a hospital". */
  built?: string;
  /** Other words that point to this type when nothing above was found. */
  hints: string;
  /** Parts a client may ask for. They are read only in projects of this type. */
  parts: string;
  items: Item[];
}
const word = (source: string, flags = "iu") => new RegExp("(?<![\\p{L}\\p{N}])(?:" + source + ")(?![\\p{L}\\p{N}])", flags);
const D = "dealbreaker", I = "important", L = "later";
const TEAM = ["The client", "The project team"];

const timeline = item("timeline", "Project length", D, word("timeline|time ?frame|schedule|duration"), "How long should the whole project take, or when must it be finished?", "text", "timeline", ["deadline"]);
const budget = item("budget", "Budget", D, word("budget|costs?|price"), "What is the total budget, and is it approved?");
const phases = item("phases", "Phases", I, word("phases?|stages?|milestones?"), "Should the work be done in phases, and which part comes first?");
const approvals = (question: string) => item("approvals", "Permits and approvals", D, word("approvals?|permits?|permissions?|clearances?|licen[cs]es?|noc"), question);
const funding = item("funding", "Funding", I, word("fund(?:s|ing|ed)?|grants?|loans?|investors?|donors?|sponsors?"), "Who pays for the project, and is the money already approved?");
const land = item("land", "Land", D, word("land|plot|site"), "Who owns the land, and is it ready to use?");
const place = (question = "Where exactly will the project be?") => item("location", "Location", D, word("locations?|address"), question);
const people = (title: string, question: string, mention = "people|users?|employees|staff") => item("people", title, I, word(mention), question, "text", "size_people");
const approver = item("approver", "Decision maker", I, word("decision|sign[- ]off|approves?|approved by"), "Who makes the final decisions and approves the work?");
const measure = (question: string) => item("measure", "How success is measured", I, word("kpis?|measures?|roi"), question);
const upkeep = (question: string) => item("maintenance", "After it is finished", L, word("maint(?:ain|enance)|operat(?:e|ions?)|support|warranty"), question);
const safety = item("safety", "Safety and quality rules", I, word("safety|quality|standards?|iso|codes?"), "Which safety and quality standards must be followed?");
const environment = item("environment", "Effect on nature", I, word("environment(?:al)?|trees?|pollution|eia"), "Is a study of the effect on nature needed, and who does it?");
const community = item("community", "People affected", I, word("residents|public|community|villagers|relocat(?:e|ion)|resettle(?:ment)?"), "Who is affected by the project, and how will they be consulted?");
const acceptance = item("acceptance", "Acceptance criteria", L, word("handover|acceptance"), "How will you check that the work is finished?");
const outputs = item("outputs", "What is handed over", I, word("reports?|drawings?|presentation|documents?"), "What should be handed over at the end: a report, drawings, files or something else?");
const owner = (title: string, question: string) => item("owner", title, I, word("in charge|responsible|owner"), question);

/** The questions come first from what usually causes a dispute in that kind of project. They are never shown as facts. */
export const DOMAINS: Record<ProjectDomain, Domain> = {
  urban_planning: {
    names: "(?:(?:city|town|urban|district|regional|village|township|area) )?master ?plans?|(?:urban|city|town|regional|village|district|neighbou?rhood|transport|mobility|zoning|land[- ]use) (?:development |improvement )?plan(?:s|ning)?|smart cit(?:y|ies)(?: (?:project|plan|programme|program|mission))?|(?:riverfront|waterfront|slum|downtown|city cent(?:re|er)|urban) (?:re)?(?:development|generation|newal|design)",
    built: "(?:new )?(?:townships?|smart town|satellite (?:city|town))",
    hints: "urban|township|zoning|town planner|city planner|municipal(?:ity)?",
    parts: "cycle (?:lanes?|tracks?|paths?)|footpaths?|pedestrian (?:zones?|streets?|paths?)|(?:public |green )?parks?|green (?:spaces?|belts?|areas?)|playgrounds?|(?:bus|metro|railway) (?:stops?|stations?|terminals?|depots?|lanes?|links?)|(?:multi-?level |public |underground )?parking|affordable housing|housing|drainage(?: system)?|sewage(?: system| treatment)?|storm ?water(?: drains?)?|street ?lights?|water supply|waste (?:collection|management)|flood control|markets?|schools?|hospitals?|clinics?|community cent(?:re|er)s?|traffic (?:signals?|management)|(?:road )?widening|(?:cctv|surveillance) cameras?|ev charging(?: stations?| points?)?|(?:public|free) wi-?fi|commercial (?:zone|area)s?|residential (?:zone|area)s?|industrial (?:zone|area)s?|lake (?:cleaning|restoration)",
    items: [
      place("Which exact area does the plan cover?"), item("area", "Area size", D, NEVER, "How large is the area?", "text", "size_area"),
      item("population", "Population", I, word("population|residents|families"), "How many people should the area serve, now and in the future?", "text", "size_people", ["size_count"]),
      approvals("Which government bodies must approve the plan, and who applies?"), timeline, budget, funding, phases, community, environment,
      item("landuse", "Land use", I, word("residential|commercial|industrial|mixed[- ]use|zon(?:es?|ing)"), "How should the land be divided between homes, business, industry and open space?"),
      item("services", "Basic services", I, word("water|drainage|sewage|power|roads?|waste"), "Which services must the plan cover: roads, water, drainage, power or waste?"),
      outputs, upkeep("Who will run and maintain the area after the plan is carried out?"),
    ],
  },
  infrastructure: {
    names: "(?:highway|expressway|metro|railway|rail|road|flyover|bridge|tunnel|airport|port|drainage|sewer(?:age)?) (?:projects?|networks?|corridors?|widening|repairs?|construction|upgrades?|extensions?)|metro (?:line|rail)s?|railway lines?|infrastructure projects?",
    built: "(?:[\\p{L}\\d]+[- ]lane |cable[- ]stayed |foot ?over ?|foot ?)?(?:highways?|expressways?|flyovers?|bridges?|tunnels?|roads?|airports?|ports?|railway stations?|metro stations?|dams?|canals?|underpass(?:es)?)",
    hints: "highway|expressway|flyover|metro rail|infrastructure|national highway|toll",
    parts: "toll (?:plazas?|booths?)|(?:service|approach) roads?|(?:entry|exit) ramps?|street ?lights?|drainage|footpaths?|crash barriers?|traffic signals?|signs?|signboards?|cctv cameras?|stations?|platforms?|escalators?|lifts?|parking|retaining walls?|rest areas?|noise barriers?|cycle lanes?|(?:metro|rail) line|signalling|ticket(?:ing)? (?:system|counters?)|(?:electric|water|gas) lines?",
    items: [
      place("Where does it start and end?"), item("length", "Length", D, NEVER, "How long is the road, line or bridge?", "text", "size_length"),
      land, approvals("Which permits and clearances are needed, and who gets them?"), timeline, budget, funding, phases,
      item("capacity", "Traffic it must carry", I, word("traffic|lanes?|passengers?|vehicles?|load"), "How much traffic or how many passengers must it carry each day?"),
      item("ground", "Ground and soil study", I, word("soil|geotechnical|survey"), "Is a survey of the land and soil ready?", "yes_no"),
      safety, environment, community,
      item("traffic_during", "Traffic during the work", L, word("diversion|divert"), "Must the present road or line stay open during the work?", "yes_no"),
      upkeep("Who maintains it after handover, and for how many years?"), acceptance,
    ],
  },
  construction: {
    names: "(?:building|housing|residential|commercial|real estate|construction|redevelopment) projects?|building construction|(?:house|home|building|society) (?:construction|redevelopment|renovation)",
    built: "(?:(?:residential|commercial|apartment|office|high-?rise|new|two|three|\\d+)[- ](?:storey )?)*(?:buildings?|apartment (?:block|complex)(?:es)?|apartments|villas?|bungalows?|houses?|ghar|makaan|makan|shopping (?:mall|complex)(?:es)?|malls?|hotels?|resorts?|towers?|farmhouses?|housing societ(?:y|ies)|showrooms?|stadiums?)",
    hints: "builder|contractor|real estate|construction site|rera|floor plan",
    parts: "(?:basement |covered |underground |visitor )?parking|lifts?|elevators?|club ?house|swimming pool|gym|gardens?|terrace|balcon(?:y|ies)|boundary wall|compound wall|security (?:room|cabin)|power backup|generator|rainwater harvesting|solar panels?|fire (?:safety|exits?|alarms?|escape)|lobby|restaurants?|food court|play area|shops|water tanks?|borewell|plumbing|electrical (?:work|wiring)|painting|flooring|cctv cameras?|servant rooms?|store ?rooms?|modular kitchens?",
    items: [
      place(), land, item("area", "Built area", D, NEVER, "What is the plot size and the built area?", "text", "size_area"),
      item("floors", "Floors", I, NEVER, "How many floors should it have?", "number", "size_floors"),
      approvals("Are the building plan and permits approved, and who gets them?"), timeline, budget,
      item("materials", "Materials", I, word("materials?|cement|steel|marble|tiles?|brands?"), "Which quality or brands of materials should be used, and who buys them?"),
      item("drawings", "Drawings", I, word("drawings?|blueprints?|architect"), "Are the architect's drawings ready?", "yes_no"),
      item("payments", "Payment stages", I, word("instal?ments?|advance|payment"), "At which stages of the work will payments be made?"),
      safety, phases, item("changes", "Changes during the work", I, NEVER, "How will changes be agreed and paid for after work begins?"),
      upkeep("Who fixes defects after handover, and for how long?"), acceptance,
    ],
  },
  energy_water: {
    names: "(?:solar|wind|hydro(?:electric)?|thermal|nuclear|biogas|power|water|renewable energy|energy|irrigation|sewage) (?:power )?(?:plants?|farms?|projects?|parks?|treatment plants?|treatment|supply (?:projects?|schemes?|networks?)|stations?)|(?:water|sewage|effluent) treatment plants?|(?:rooftop )?solar (?:panels?|systems?|installation)|desalination plants?|(?:electric(?:ity)?|power) (?:grid|substations?|transmission lines?)|green hydrogen(?: plants?)?|water pipelines?",
    hints: "renewable|solar|wind energy|wind turbines?|megawatts?|substation|water supply|borewells?",
    parts: "battery (?:storage|backup)|grid connection|net metering|substations?|transmission lines?|inverters?|transformers?|(?:smart )?meters?|pump(?:s|ing stations?)|pipelines?|(?:overhead |storage )?tanks?|reservoirs?|control room|(?:remote )?monitoring(?: system)?|access roads?|fencing|water filters?|leak detection|rainwater harvesting|street ?lights?",
    items: [
      item("capacity", "Capacity", D, word("capacity|output"), "How much power or water must it produce or supply?", "text", "size_power"),
      place(), land, approvals("Which licences and clearances are needed, and who gets them?"), timeline, budget, funding,
      item("connection", "Connection", I, word("grid|connect(?:ion|ed)?|pipelines?"), "Where will it connect to the grid or the water network, and is that allowed already?"),
      item("buyer", "Who uses it", I, word("discom|ppa|consumers?|households?"), "Who will use or buy the power or water?"),
      environment, safety, phases, community, upkeep("Who runs and repairs it after it starts, and for how many years?"),
      item("trial", "Trial run", L, word("trial|test run|commissioning"), "How long must the trial run be, and what result must it reach?"),
    ],
  },
  manufacturing: {
    names: "(?:factory|plant|production line|manufacturing (?:unit|plant|line)) (?:setup|set-up|automation|expansion|layout)|(?:manufacturing|production|assembly|processing|bottling|packaging) (?:units?|plants?|lines?|facilit(?:y|ies))",
    built: "(?:new |second |third )?(?:factor(?:y|ies)|(?:food |textile |steel |garment )?(?:mills?|workshops?)|production facilit(?:y|ies))",
    hints: "manufactur(?:e|ing)|factory|assembly line|raw materials?|machinery",
    parts: "assembly lines?|paint shop|packing (?:area|line|section)|packaging line|testing (?:area|lab|section)|quality (?:lab|check(?:s|ing)?)|(?:raw material )?(?:storage|store|warehouse)|loading (?:bay|dock)s?|cold storage|conveyor(?: belt)?s?|robots?|machines?|boilers?|power backup|generator|effluent treatment|canteen|worker(?:s['\u2019]?)? (?:housing|rooms?)|fire safety|office block|training(?: for (?:workers|staff|operators))?|automation",
    items: [
      item("output", "Output", D, word("capacity|output|per (?:day|month|year)|a (?:day|month|year)"), "How much must it produce each day or month?", "text", "size_output"),
      place(), land, approvals("Which factory licences and clearances are needed, and who gets them?"), timeline, budget,
      item("machines", "Machines", D, word("machines?|machinery|equipment"), "Which machines are needed, and who buys and installs them?"),
      item("materials", "Raw materials", I, word("raw materials?|suppliers?"), "Where will the raw materials come from?"),
      item("utilities", "Power and water", I, word("electricity|power|water|gas"), "How much power and water does it need, and is the connection ready?"),
      people("Workers", "How many workers will it have, and who hires and trains them?", "workers?|labou?r|staff|operators?"),
      safety, environment, phases, item("trial", "Trial production", I, word("trial|test run|pilot"), "Which trial result must be reached before handover?"), upkeep("Who services the machines after handover?"),
    ],
  },
  healthcare: {
    names: "hospital (?:projects?|expansion|construction|upgrade|renovation)|(?:health ?care|public health|vaccination|telemedicine|medical) (?:projects?|programmes?|programs?|facilit(?:y|ies)|cent(?:re|er)s?|camps?|drives?|services?)|health camps?",
    built: "(?:(?:multi-?speciality|super-?speciality|children['\u2019]?s|maternity|eye|dental|cancer|general|private|government|new) )*(?:hospitals?|clinics?|nursing homes?|diagnostic (?:labs?|cent(?:re|er)s?)|health cent(?:re|er)s?|operation theatres?|blood banks?)",
    hints: "patients?|doctors?|nurses?|icu|medical equipment|hospital",
    parts: "emergency(?: (?:ward|room|department))?|icus?|nicu|operation theat(?:re|er)s?|(?:general |maternity |children['\u2019]?s )?wards?|private rooms?|blood bank|pharmacy|(?:pathology |diagnostic )?labs?|x-?ray|mri|ct scan(?:ner)?|dialysis(?: unit)?|ambulances?|oxygen (?:plant|supply|line)|outpatient (?:department|area)|opd|waiting (?:area|room)s?|patient records?|telemedicine|ramps?|lifts?|parking|power backup|mortuary|cafeteria|helpdesk|waste disposal|staff (?:rooms?|housing)|ventilators?",
    items: [
      item("beds", "Beds or patients", D, word("capacity|patients? (?:per|a|each) day"), "How many beds does it need, or how many patients must it treat each day?", "text", "size_beds", ["size_people"]),
      item("services", "Medical services", D, word("speciali[st]\\w*|departments?|surgery|treatment"), "Which medical departments and services must it have?", "text", "services"),
      place(), approvals("Which health licences and permits are needed, and who gets them?"), timeline, budget, funding,
      item("equipment", "Medical equipment", I, word("equipment|machines?"), "Which medical equipment is needed, and who buys it?"),
      people("Doctors and staff", "How many doctors and staff are needed, and who hires them?", "doctors?|nurses?|staff"),
      item("records", "Patient records", I, word("records?|privacy|data"), "How must patient records be kept private?"),
      safety, phases, item("emergency_plan", "Work in a running hospital", L, word("running|existing|current"), "Must patients be treated while the work goes on?", "yes_no"),
      upkeep("Who runs the building and services the equipment afterwards?"), acceptance,
    ],
  },
  public_service: {
    names: "(?:citizen|common|public) (?:services?|help) cent(?:re|er)s?|(?:government|public|citizen|e-?governance|welfare|ration|pension|sanitation|digital india) (?:projects?|schemes?|programmes?|programs?|services?|missions?)|(?:smart|citizen) helpline|census|voter (?:awareness|registration)(?: drive)?",
    built: "(?:police stations?|fire stations?|government offices?|public (?:toilets?|librar(?:y|ies)))",
    hints: "citizens?|ministry|government|municipal corporation|panchayat|tender|district collector",
    parts: "helpline|help ?desks?|service counters?|online (?:applications?|forms?|payments?)|(?:birth|death|income|caste) certificates?|ration cards?|licen[cs]es?|complaints?(?: (?:system|tracking|desk))?|mobile vans?|home visits?|staff training|awareness (?:drives?|campaigns?)|sms (?:alerts?|updates?)|(?:public )?dashboard|door[- ]to[- ]door (?:service|survey|collection)|document verification|wheelchair access|local language support",
    items: [
      people("Who it serves", "Which citizens is it for, and how many?", "citizens?|people|families|farmers?|beneficiar(?:y|ies)"),
      place("Which areas or districts does it cover?"), approvals("Which department approves it, and which orders are still needed?"), timeline, budget, funding,
      item("rules", "Who can use it", D, word("eligib(?:le|ility)|criteria"), "Who is allowed to use the service, and how is that checked?"),
      item("law", "Rules and tender", I, word("tender|procurement|law|act|policy|policies"), "Which laws, policies or tender rules must be followed?"),
      item("channels", "How people reach it", I, word("online|offline|office|counter|phone"), "How will people use it: online, by phone or at an office?"),
      item("access", "Access for everyone", I, word("language|disabled|accessib\\w*|elderly|wheelchair"), "Which languages and which access needs must be supported?"),
      item("privacy", "Personal data", I, word("aadhaar|privacy|personal data"), "Which personal data is collected, and how is it protected?"),
      phases, item("complaints", "Complaints", L, word("complaints?|grievances?"), "How will complaints be handled, and how fast?"), measure("Which numbers will show that the service works?"), upkeep("Who runs the service after it starts?"),
    ],
  },
  marketing: {
    names: "(?:(?:digital|social media|brand|email|influencer|performance|content|festive|outdoor|integrated|summer|winter|diwali) )?(?:marketing|ad|advertising|awareness|branding|promotion(?:al)?) (?:campaigns?|plans?|strateg(?:y|ies)|projects?|drives?)|(?:brand|email|influencer|ad|sales|festive|whatsapp) campaigns?|(?:re-?brand(?:ing)?|brand (?:strategy|identity|refresh))|media plans?|(?:tv|radio|newspaper) (?:ads?|commercials?)|go viral",
    hints: "marketing|advertis(?:e|ing|ement)|campaign|brand awareness|branding",
    parts: "(?:instagram|facebook|google|youtube|linkedin|tv|radio|newspaper|print|online|search|video|social media) (?:ads?|spots?|adverts?|posts?|reels?|campaigns?)|tv commercials?|radio (?:jingles?|spots?)|billboards?|hoardings?|influencers?(?: (?:posts?|videos?|marketing))?|emailers?|(?:email|sms|whatsapp) (?:campaigns?|messages?)|landing pages?|flyers?|leaflets?|standees?|posters?|(?:college |mall |street |road ?show )(?:events?|activations?|plays?)|road ?shows?|contests?|giveaways?|discounts?|(?:launch |festive )?offers?|loyalty (?:programme|program|cards?)|free samples?|sampling|press releases?|seo|blog posts?|photo ?shoots?|slogans?|taglines?|referral (?:programme|program)",
    items: [
      item("goal", "Main goal", D, word("goal|aim|objective"), "What is the main goal?", ["More people know the brand", "More sales", "More leads", "Keep present customers"], "objective"),
      item("audience", "Target audience", D, word("audience|customers?|women|men|students?|youth|families|aged?"), "Who should it reach? Please give the age, place and interests."),
      budget, item("spend", "Ad spend", I, word("ad spend|media spend"), "Does the budget include the money paid for the ads?", "yes_no"),
      item("channels", "Channels", D, word("instagram|facebook|google|tv|radio|newspapers?|outdoor|online|offline|channels?"), "Where should it run: social media, search, TV, print or outdoors?"),
      item("timeline", "Campaign dates", D, word("dates?|weeks?|months?"), "When should it start and end?", "text", "timeline", ["deadline"]),
      item("location", "Places", I, word("cit(?:y|ies)|state|region|nationwide|all india"), "In which places should it run?"),
      item("message", "Main message", I, word("message|slogan|tagline|usp"), "What is the one thing people should remember?"),
      item("brand", "Brand rules", I, word("brand (?:guide(?:lines?)?|colou?rs?|book|rules?)|logo"), "Are there brand colours, a logo and rules to follow?", "yes_no"),
      item("content_maker", "Who makes the content", I, word("photos?|videos?|content|creatives?"), "Who makes the photos, videos and text?", TEAM, "content_ownership"),
      measure("Which numbers will show that it worked, and what is the target?"), approver,
      item("revisions", "Revision limit", I, word("revisions?"), "How many rounds of changes are included?", "number", "revision_limit"),
      item("claims", "Claims to prove", L, word("guarantee[ds]?|proven|best|no\\.? ?1"), "Does the ad make any promise that must be proved or approved by law?", "yes_no"),
    ],
  },
  product_launch: {
    names: "(?:(?:new|product|app|brand|book|car|phone|store|service|market) )?(?:launch (?:plans?|events?|strateg(?:y|ies)|campaigns?|projects?)|launch of (?:a |an |our |the )?(?:new )?[\\p{L}]+)|(?:product|brand|new product|service) launch(?:es)?|go[- ]to[- ]market (?:plans?|strateg(?:y|ies))|new product development",
    hints: "launch(?:ing)? (?:a|our|the|new) [\\p{L} ]{0,20}product|pre-?orders?|prototype|go[- ]to[- ]market",
    parts: "press (?:events?|releases?|conference|kit)|influencer (?:videos?|posts?)|influencers?|pre-?orders?(?: offers?)?|(?:launch |early[- ]bird )?(?:offers?|discounts?)|(?:product )?(?:demos?|videos?|photos?|brochures?|packaging|samples?)|free (?:samples?|trials?)|landing page|(?:tv|online|instagram|facebook|google|print|radio) ads?|dealer (?:meet|training)|sales (?:team )?training|store displays?|unboxing videos?|beta (?:test(?:ing)?|users?)|customer (?:support|care)|warranty|user manual|waiting list",
    items: [
      item("product", "The product", D, word("prototype|features?|product is"), "What exactly is being launched, and is it ready?"),
      item("timeline", "Launch date", D, word("launch date|dates?"), "What is the launch date?", "date", "timeline", ["deadline"]),
      item("audience", "Target customers", D, word("audience|customers?|buyers?|aged?"), "Who will buy it?"), budget,
      item("price", "Selling price", D, word("pric(?:e|ing)|mrp"), "What will it cost the customer?"),
      item("channels", "Where it is sold", I, word("stores?|online|amazon|flipkart|dealers?|retail"), "Where will people buy it: online, in shops or through dealers?"),
      item("location", "Places", I, word("cit(?:y|ies)|countr(?:y|ies)|nationwide"), "In which places will it launch first?"),
      item("stock", "Stock", I, word("stock|inventory|units?"), "How many units will be ready on the launch day?"),
      approvals("Which certificates or approvals does the product need before it can be sold?"),
      measure("Which sales or numbers will make the launch a success?"),
      item("support", "Customer support", I, word("support|returns?|warranty"), "Who answers customers and handles returns after the launch?"), approver,
      item("backup", "If the date moves", L, word("delay(?:ed)?|postpone"), "What happens if the product is not ready on the launch date?"),
    ],
  },
  enterprise_software: {
    names: "(?:(?:cloud|custom|new|sap|oracle|odoo|zoho|salesforce) )?(?:erp|crm|hrms|hris)(?: (?:software|system|implementation|rollout|migration|upgrade|setup|project|integration))?|(?:sap|salesforce|oracle|odoo) (?:implementation|rollout|migration|upgrade|setup|project)|(?:hospital|school|inventory|payroll|document|project|warehouse|order|fleet|leave|visitor|asset|learning|library|hotel|attendance|billing|accounting) (?:management )?(?:software|systems?)|(?:cloud|data ?cent(?:re|er)|system|server|email) migration|digital transformation|intranet|company software",
    built: "sap|salesforce|oracle|odoo",
    hints: "erp|crm|legacy system|software rollout|integrat(?:e|ion) with|saas",
    parts: "(?:finance|accounts?|accounting|inventory|payroll|hr|purchase|sales|billing|production|stock|attendance|leave|reports?|reporting|crm|warehouse) (?:modules?|management|tracking)|payroll|finance|accounting|(?:purchase|sales|hr|production|billing)(?=,)|inventory|invoic(?:es|ing)|billing|attendance|leave requests?|expense claims?|approval (?:workflows?|flows?)|single sign[- ]on|sso|user roles?|(?:mobile|android|ios) app|dashboards?|reports?|email alerts?|audit (?:trail|log)|data migration|(?:tally|sap|excel|whatsapp|gst|bank|email) integration|integration with [\\p{L}\\p{N}]+|user training|training|help ?desk|backups?|offline access|barcode scanning|customer portal|vendor portal",
    items: [
      people("Users", "How many people will use it, and in which departments?", "users?|employees|staff|departments?"),
      item("modules", "Main functions", D, word("modules?|features?|functions?"), "Which parts of the business must it cover first?", "text", "feature"),
      item("data", "Old data", D, word("old data|existing data|data migration|migrat(?:e|ion)|excel"), "Which old data must be moved, and who cleans it?"),
      item("integrations", "Other systems", D, word("integrat\\w*|connect(?:ed|ion)? (?:to|with)|existing systems?|current systems?"), "Which other systems must it connect to?"),
      budget, timeline,
      item("product", "Product choice", I, word("sap|oracle|odoo|zoho|salesforce|tally|microsoft|custom"), "Should it be a ready product or built for you?", ["A ready product", "Built for us", "Not decided"]),
      item("hosting", "Where it runs", I, word("cloud|on[- ]premises?|servers?|hosting"), "Should it run in the cloud or on your own servers?", ["Cloud", "Our own servers", "Not decided"]),
      item("security", "Access and security", I, word("security|access|permissions?|roles?"), "Who may see and change which data?"),
      item("rollout", "Start plan", I, word("pilot|go[- ]live|phases?"), "Should everyone start on one day, or team by team?", ["Everyone on one day", "Team by team"], "phases"),
      item("training", "Training", I, word("train(?:ing)?"), "Who trains the staff, and how many people?"), approver,
      item("stop", "Work during the change", I, word("downtime|parallel"), "How long may the present system be switched off during the change?"),
      upkeep("Who supports users and fixes problems after the start, and for how long?"), acceptance,
    ],
  },
  data_ai: {
    names: "(?:sales|kpi|analytics|power bi|data|management|executive|mis|finance|business|tableau) dashboards?|data (?:warehouses?|lakes?|platforms?|pipelines?|analytics|analysis|science|cleaning|strategy)(?: projects?)?|(?:machine learning|ml|ai|artificial intelligence|deep learning|computer vision|forecasting|prediction|recommendation) (?:models?|projects?|systems?|solutions?|tools?|chatbots?|engines?|assistants?)|(?:demand|sales) forecast(?:ing)?|(?:ai|support) chatbots?|business intelligence|predictive (?:model|analytics|maintenance)",
    hints: "dashboards?|power bi|tableau|machine learning|analytics|data scientist|dataset|artificial intelligence",
    parts: "(?:daily|weekly|monthly|automatic|live) (?:reports?|updates?|alerts?)|charts?|filters?|forecasts?|predictions?|alerts?|(?:revenue|sales|profit|stock|customers?) by [\\p{L}]+(?: and [\\p{L}]+)?|maps?|export to (?:excel|pdf)|user roles?|mobile view|data cleaning|(?:sap|excel|crm|erp|tally|google analytics) (?:data|integration|connection)|chatbot|image recognition|face recognition|sentiment analysis|customer segments?|fraud detection|recommendations?|api",
    items: [
      item("question", "Question to answer", D, word("decisions?|insights?|questions?"), "Which decision or question should the data help with?", "text", "objective"),
      item("data", "Data sources", D, word("data|excel|sap|databases?|sheets?"), "Where is the data now, and how much is there?"),
      item("quality", "Data quality", I, word("clean|quality|errors?|duplicates?|missing"), "Is the data complete and correct, and who fixes it if not?"),
      item("access", "Data access", D, word("access|permission"), "Who gives access to the data, and is it allowed to be used?"),
      item("privacy", "Personal data", I, word("privacy|personal|confidential|gdpr|dpdp"), "Does it include personal or secret data?", "yes_no"),
      people("Who uses it", "Who will use the result, and how often?", "users?|team|managers?|leadership"), timeline, budget,
      item("accuracy", "Accuracy", I, word("accura(?:te|cy)|errors?"), "How accurate must it be to be useful, and how will that be checked?", "text", "measure"),
      item("refresh", "Updates", I, word("real[- ]time|daily|weekly|live|refresh"), "How often must the data be updated?", ["Live", "Daily", "Weekly", "Monthly"]),
      item("human", "Who decides", I, word("automatic(?:ally)?|human|manual(?:ly)?"), "May the system decide by itself, or must a person approve?", ["A person approves", "The system decides"]),
      item("hosting", "Where it runs", L, word("cloud|servers?"), "Should it run in the cloud or on your own servers?", ["Cloud", "Our own servers", "Not decided"]),
      upkeep("Who keeps it correct and up to date later?"),
    ],
  },
  cybersecurity: {
    names: "(?:cyber ?security|information security|it security|security|compliance|gdpr|iso ?27001|soc ?2|pci(?:[- ]dss)?|data protection) (?:audits?|assessments?|programmes?|programs?|projects?|reviews?|certifications?|certificates?|testing|training|polic(?:y|ies)|upgrades?)|(?:penetration|vulnerability) (?:tests?|testing|assessments?)|iso ?27001|soc ?2|vapt",
    hints: "cyber ?security|hacked|ransomware|data breach|phishing|firewalls?|compliance",
    parts: "penetration test(?:ing|s)?|vulnerability scans?|(?:staff )?phishing (?:tests?|training)|(?:staff |security |awareness )training|firewalls?|antivirus|(?:two|multi)[- ]factor (?:login|authentication)|mfa|backups?|encryption|access control|incident (?:response|plan)(?: plan)?|(?:security )?polic(?:y|ies)|risk (?:register|assessment)|24[/x]7 monitoring|monitoring|password (?:policy|manager)|vendor (?:checks?|reviews?)|gap analysis|audit reports?|data classification",
    items: [
      item("systems", "What to protect", D, word("servers?|systems?|apps?|websites?|networks?|laptops?"), "Which systems, offices and data are included?"),
      item("permission", "Permission to test", D, word("permission|authori[sz]ed?"), "Who gives written permission for the tests, and when may they run?"),
      item("standard", "Rule or standard", D, word("iso|gdpr|soc|pci|rbi|dpdp|standards?"), "Which law or standard must be met, and by when?"), timeline, budget,
      item("incident", "Past problems", I, word("hacked|breach|attack|incident"), "Has there been an attack or a data leak before?", "yes_no"),
      item("fixing", "Who fixes the problems", I, word("fix(?:es|ing)?|repair|remediat\\w*"), "Who fixes the problems that are found?", TEAM),
      item("sensitive", "Sensitive data", I, word("personal data|customer data|card data|confidential"), "Which sensitive data is stored, and where?"),
      people("Staff", "How many people need training or access rules?"), outputs, approver,
      item("monitoring", "After the project", L, word("monitor(?:ing)?"), "Who watches for attacks after the project ends?", "text", "maintenance"),
    ],
  },
  hr_training: {
    names: "(?:(?:employee|staff|corporate|sales|leadership|safety|soft skills?|onboarding|induction|management|skill|customer service|compliance|technical) )?(?:training|onboarding|upskilling|learning and development|l&d) (?:programmes?|programs?|projects?|plans?|sessions?|workshops?|modules?|calendar)|(?:employee|staff|corporate|sales|leadership|safety|soft skills?|customer service) training|train (?:our |the |my )?(?:\\d+ )?(?:new )?(?:[\\p{L}]+ ){0,2}(?:staff|employees|team|managers|workers|teachers|salespeople)|(?:hiring|recruitment|recruiting|talent|employee engagement|performance review|appraisal|internship) (?:drives?|plans?|projects?|campaigns?|programmes?|programs?|process(?:es)?|systems?)|(?:employee|hr|leave) (?:handbook|polic(?:y|ies)|survey)|team building(?: (?:event|activity|workshop))?",
    hints: "recruit(?:ment|ing)?|hiring|employees? training|human resources|upskill|trainer",
    parts: "workshops?|role ?plays?|(?:final |online )?(?:tests?|quiz(?:zes)?|exams?|assessments?)|certificates?|(?:online|classroom|practical|live) (?:sessions?|classes|training)|videos?|handbooks?|(?:training |study )?materials?|feedback (?:forms?|survey)|one[- ]to[- ]one coaching|coaching|mentor(?:s|ing)|(?:job|linkedin|naukri) (?:ads?|posts?)|interviews?|background checks?|campus (?:visits?|hiring|drives?)|offer letters?|onboarding|group activities|case studies|attendance (?:tracking|report)",
    items: [
      people("People", "How many people is it for, and what are their roles?", "employees|managers?|staff|freshers?|team"),
      item("goal", "Goal", D, word("goal|aim|objective|learn|skills?"), "What should people be able to do afterwards, or which jobs must be filled?", "text", "objective"),
      timeline, budget, item("format", "Format", D, word("online|classroom|in person|offline|hybrid|workshops?"), "Should it be online, in person or both?", ["Online", "In person", "Both"]),
      item("location", "Place", I, word("office|venue|hall|campus"), "Where will it take place?"),
      item("materials", "Materials", I, word("materials?|content|slides"), "Who prepares the content and materials?", TEAM),
      item("trainer", "Trainer", I, word("trainers?|coach(?:es)?|experts?|recruiters?"), "Who runs it: your own staff or outside experts?", ["Our own staff", "Outside experts"]),
      item("worktime", "Working hours", I, word("weekends?|working hours|shifts?|evenings?"), "Should it happen during working hours?", "yes_no"),
      item("language", "Language", I, word("hindi|english|marathi|tamil|languages?"), "In which languages should it be?"),
      measure("How will you check that it worked?"), item("repeat", "Repeat", L, word("repeat|every year|monthly|quarterly"), "Will it be repeated for new people?", "yes_no"),
    ],
  },
  process_change: {
    names: "(?:business )?process (?:improvement|re-?engineering|automation|redesign|mapping|change)(?: projects?)?|change management(?: (?:plan|programme|program|project))?|(?:lean|six sigma|kaizen|5s)(?: (?:projects?|programmes?|programs?|implementation))?|(?:cost|waste|time) (?:reduction|saving)s?(?: (?:projects?|plans?|programmes?|programs?))?|(?:company|organi[sz]ation(?:al)?|team|department) restructuring|mergers?(?: integration)?|(?:improve|fix|redesign|streamline|automate|speed up|simplify) (?:our |the |my )?(?:[\\p{L}]+ ){0,3}process(?:es)?|sops?|standard operating procedures?",
    hints: "workflow|bottlenecks?|efficiency|turnaround time|restructur(?:e|ing)|process",
    parts: "(?:online |digital |single |one )?(?:forms?|checklists?|templates?)|approval (?:steps?|flows?|levels?)|clear (?:owners?|roles?)|(?:process|flow) (?:maps?|charts?)|automat(?:ic|ed) (?:emails?|reminders?|reports?|alerts?)|(?:staff |team )?training|(?:weekly|monthly|daily) (?:reviews?|reports?|meetings?)|dashboards?|sops?|standard operating procedures?|helpdesk|ticket(?:ing)? system|pilot(?: run)?|communication plan|feedback (?:forms?|surveys?)|audits?",
    items: [
      item("process", "Which process", D, NEVER, "Which process should change, from which step to which step?", "text", "deliverable"),
      item("problem", "Present problem", D, word("problems?|delays?|errors?|takes|slow|issues?"), "What goes wrong today, and how often?"),
      measure("Which number should improve, and by how much?"), timeline, budget,
      people("Teams affected", "Which teams are affected, and how many people?", "teams?|departments?|staff|employees"), approver,
      owner("Process owner", "Who owns the process after the change?"),
      item("tools", "Tools", I, word("software|tools?|systems?|excel|sap"), "Must present tools stay, or may new ones be bought?", ["Keep present tools", "New tools are fine"]),
      item("resistance", "Staff support", I, word("resistance|union|support"), "Who explains the change to the staff, and may jobs or roles change?"),
      item("pilot", "Trial first", I, word("pilot|trial|test"), "Should it be tried with one team first?", "yes_no", "phases"),
      item("training", "Training", I, word("train(?:ing)?"), "Who trains the staff on the new way of working?"),
      upkeep("Who checks that people keep to the new process?"),
    ],
  },
  office_setup: {
    names: "office (?:setup|set-up|relocation|move|shifting|renovation|interiors?|fit-?out|expansion)|(?:relocate|move|shift|moving|relocating|shifting) (?:our |the |my )?(?:head |main |branch )?offices?|(?:workspace|workplace) (?:design|setup|relocation)|co-?working (?:spaces?|setup)",
    built: "(?:new |branch |head |regional |small |main )*(?:offices?|workspaces?|co-?working spaces?|call cent(?:re|er)s?)",
    hints: "office space|workstations?|new office|relocat(?:e|ion|ing)",
    parts: "meeting rooms?|conference rooms?|cabins?|workstations?|desks?|chairs?|furniture|reception(?: area)?|pantry|cafeteria|server room|internet|wi-?fi|network cabling|cctv cameras?|access control|biometric(?: attendance)?|phone booths?|parking|power backup|air conditioning|ac|lockers?|signage|printers?|video conferencing|prayer room|first aid(?: room)?|fire (?:safety|alarms?)|packing|movers|recreation (?:room|area)|gym",
    items: [
      place("What is the address, and is the space already rented or bought?"),
      people("People", "How many people will work there, now and in two years?", "employees|staff|people|team"),
      item("area", "Space", I, NEVER, "How large is the space?", "text", "size_area"),
      item("timeline", "Move date", D, word("dates?|lease"), "On which date must people start working there?", "date", "timeline", ["deadline"]), budget,
      item("it", "Internet and computers", D, word("internet|wi-?fi|network|servers?|computers?"), "Who sets up the internet, phones and computers, and by when?"),
      item("furniture", "Furniture", I, word("furniture|desks?|chairs?|workstations?"), "Will you use the old furniture or buy new?", ["Use the old", "Buy new", "Some of both"]),
      approvals("Which permits are needed from the building, the fire office and the city?"),
      item("stop", "Work during the move", I, word("downtime|weekend|stop"), "How long may work stop during the move?"),
      item("old_office", "Old office", I, word("old office|current office|lease"), "When does the old lease end, and who empties and repairs the place?"),
      item("design", "Design preference", L, word("colou?rs?|styles?|theme|open plan"), "Which look and layout do you want?"), vendorItem(), acceptance,
    ],
  },
  supply_chain: {
    names: "supply chain(?: (?:projects?|management|improvement|planning|strategy|optimi[sz]ation))?|(?:vendor|supplier) (?:selection|management|onboarding|purchasing|audit|development)|procurement(?: (?:projects?|process|plans?|strategy))?|(?:warehouse|logistics|distribution|delivery|inventory|fleet) (?:networks?|setup|set-up|projects?|optimi[sz]ation|planning|automation|management)|bulk purchas(?:e|ing)|(?:import|export) (?:setup|project)s?",
    built: "(?:central |new |cold storage |regional |second )*(?:warehouses?|distribution cent(?:re|er)s?|fulfil?ment cent(?:re|er)s?|cold (?:storage|chain)|delivery networks?)",
    hints: "suppliers?|vendors?|logistics|procurement|warehouse|freight|inventory",
    parts: "barcode scanning|barcodes?|rfid|cold storage|(?:live |gps |order |shipment |vehicle )tracking|(?:own )?(?:trucks?|vans?|fleet)|racks?|racking|loading (?:bays?|docks?)|forklifts?|packing (?:area|station)|returns? (?:handling|process|area)|stock (?:alerts?|reports?|counts?)|supplier (?:portal|scorecards?|contracts?|audits?)|purchase orders?|route planning|same[- ]day delivery|next[- ]day delivery|quality checks?|backup suppliers?|insurance|customs(?: clearance)?",
    items: [
      item("goods", "Goods", D, word("goods|products?|items?|materials?"), "Which goods are moved or bought, and how much each month?"),
      item("location", "Places", D, word("cit(?:y|ies)|states?|regions?|countr(?:y|ies)"), "From where to where do the goods move?"), timeline, budget,
      item("suppliers", "Suppliers", D, word("suppliers?|vendors?"), "How are suppliers chosen, and who signs the contracts?"),
      item("service", "Delivery time", I, word("days?|hours?|delivery time"), "How fast must goods arrive?", "text", "measure"),
      item("storage", "Storage", I, word("storage|warehouse|temperature|cold"), "How much storage is needed, and do any goods need special care?"),
      item("quality", "Quality checks", I, word("quality|inspect(?:ion)?|damaged?"), "Who checks the quality, and what happens to damaged goods?"),
      item("system", "Software", I, word("software|erp|systems?|excel"), "Which software tracks orders and stock now?"),
      item("backup", "If a supplier fails", I, word("backup|alternative|risk"), "What is the plan if a supplier is late or stops?"),
      item("payments", "Payment terms", L, word("credit|payment terms|advance"), "What payment terms do suppliers get?"), approver,
    ],
  },
  strategy_research: {
    names: "market (?:(?:research|survey|study|analysis)(?: reports?)?|entry(?: (?:plan|strategy))?)|(?:business|growth|corporate|expansion|pricing|sales|digital|brand|investment) (?:strateg(?:y|ies)|plans?)|(?:customer|consumer|competitor|feasibility|industry|user) (?:research|surveys?|stud(?:y|ies)|analysis|report)|feasibility (?:stud(?:y|ies)|reports?)|swot(?: analysis)?|(?:five|three|ten|\\d+)[- ]year (?:business )?(?:plan|strategy)|consulting project",
    hints: "competitors?|market share|survey|consultant|feasibility|expansion",
    parts: "(?:customer |expert |phone )?interviews?|focus groups?|(?:online |field |phone )?surveys?|competitor (?:analysis|comparison|prices?)|price (?:comparison|study)|swot(?: analysis)?|financial model|(?:sales |revenue )?forecasts?|(?:final |detailed )?(?:report|presentation)|executive summary|recommendations?|action plan|store visits?|mystery shopping|customer segments?|market size|pitch deck|workshops?",
    items: [
      item("question", "Decision to make", D, word("decide|decisions?|whether|goal"), "Which decision will you make with the result?", "text", "objective"),
      item("market", "Market", D, word("market|industry|segment|customers?"), "Which market, customers and competitors should it cover?"),
      item("location", "Places", I, word("cit(?:y|ies)|states?|regions?|countr(?:y|ies)|india"), "Which places should it cover?"), timeline, budget,
      item("method", "Method", I, word("surveys?|interviews?|focus groups?|desk research"), "How should the facts be collected: surveys, interviews or published data?"),
      people("Sample size", "How many people should be asked?", "people|customers?|respondents?|sample"),
      item("data", "Present data", I, word("data|reports?"), "Which company data or older studies can be used?"), outputs, approver,
      item("secret", "Secrecy", I, word("confidential|nda|secret"), "Is the project secret, and is a signed agreement needed?", "yes_no"),
      item("action", "After the report", L, word("implement(?:ation)?|execut(?:e|ion)"), "Should the team also help to carry out the plan?", "yes_no", "maintenance"),
    ],
  },
  architecture_interior: {
    names: "(?:interior|architectural|architecture|landscape|3d|home|kitchen|bedroom|living room|shop|cafe|restaurant) (?:design(?:ing|s)?|drawings?|interiors?|makeover|renovation|layout|plans?)(?: projects?)?|interiors?|(?:house|floor|building|home) (?:plans?|designs?|elevation)|landscaping",
    hints: "architects?|interior|modular kitchen|renovat(?:e|ion)|false ceiling|floor plan|vastu",
    parts: "modular kitchen|study (?:corner|room|area)|wardrobes?|false ceiling|(?:tv|storage) units?|balcony(?: garden)?|gardens?|terrace(?: garden)?|lighting|flooring|wall ?paper|painting|curtains?|furniture|pooja room|home office|home theatre|(?:guest|master|kids['\u2019]?) (?:bed)?rooms?|bathrooms?|seating(?: area)?|3d (?:views?|renders?|models?)|floor plans?|elevations?|drawings|staircase|skylights?|ventilation|parking|swimming pool",
    items: [
      place("What is the address, and may the team visit it?"), item("area", "Area size", D, word("sq"), "How large is the space?", "text", "size_area"),
      item("rooms", "Rooms", I, word("rooms?|kitchen|bathrooms?|bhk"), "Which rooms or spaces are included?", "text", "feature"),
      budget, timeline, item("design", "Design preference", D, word("colou?rs?|styles?|theme|traditional|contemporary"), "Can you share pictures of a look you like?"),
      item("service", "Design or full work", D, word("turnkey|execution|supervis(?:e|ion)|only design"), "Do you need only the design, or also the building work?", ["Only the design", "Design and building work"]),
      item("materials", "Materials", I, word("materials?|wood|marble|tiles?|plywood|brands?"), "Which materials do you prefer, and who buys them?"),
      approvals("Which approvals are needed from the city, the society or the landlord?"),
      item("structure", "Walls and structure", I, word("walls?|structur(?:e|al)|demolish"), "May walls be moved or removed?", "yes_no"),
      item("living", "People living there", I, word("living|occupied|vacant|empty"), "Will people live or work there during the work?", "yes_no"),
      item("revisions", "Revision limit", I, word("revisions?"), "How many rounds of changes are included?", "number", "revision_limit"), outputs, upkeep("Who fixes defects afterwards, and for how long?"),
    ],
  },
  events: {
    names: "(?:(?:annual|corporate|tech|college|music|cultural|product|sports|medical|business|international|national|school|charity|food|book|trade) )*(?:conferences?|seminars?|summits?|exhibitions?|trade fairs?|trade shows?|expos?|festivals?|award (?:nights?|functions?|ceremon(?:y|ies))|concerts?|hackathons?|tournaments?|conclaves?|annual (?:day|meet|function)(?: (?:function|event|celebrations?))?|town ?halls?)|event (?:management|planning|plans?)|wedding planning",
    built: "(?:(?:press|launch|college|charity|sports|company|family|birthday|music|cultural|networking|outdoor) )?(?:events?|weddings?|receptions?|part(?:y|ies)|ceremon(?:y|ies)|gatherings?|get[- ]togethers?|functions?)",
    hints: "venue|guests|delegates|attendees|stage|banquet",
    parts: "registration(?: desk)?|live ?stream(?:ing)?|(?:veg(?:etarian)? )?(?:lunch|dinner|breakfast|snacks|catering|food|tea|drinks)|stage(?: (?:setup|decoration))?|sound(?: system)?|lights?|lighting|decorations?|flowers?|photographers?|photography|videographers?|videography|dj|live (?:band|music)|anchor|host|speakers?|panel discussions?|workshops?|stalls?|booths?|sponsors?|invitations?|invites?|name badges?|goodie bags?|gifts?|hotel rooms?|transport|airport pickup|parking|security|first aid|tickets?|ticketing|translation|projectors?|led (?:screens?|walls?)|certificates?|mehendi|sangeet",
    items: [
      item("timeline", "Event date", D, word("dates?|days?"), "On which date, and for how many days?", "text", "timeline", ["deadline"]),
      item("location", "Venue", D, word("venue|hall|hotel|lawn|auditorium"), "Where will it be, and is the venue booked?"),
      people("Guests", "How many guests do you expect?", "guests?|people|attendees|participants|delegates"), budget,
      item("programme", "Programme", I, word("schedule|agenda|programme|program"), "What should happen during the event, and at what time?"),
      item("food", "Food", I, word("food|lunch|dinner|catering|veg(?:etarian)?|snacks"), "What food is needed, and for how many people?"),
      approvals("Which permissions are needed, such as police, fire or music licence?"),
      item("invites", "Invitations", I, word("invit(?:e|es|ation|ations)|registration|tickets?"), "How will people be invited or register, and do they pay?"),
      item("vendors", "Vendors", I, word("vendors?|suppliers?|caterers?"), "Who books and pays the vendors?", TEAM),
      item("backup", "Backup plan", I, word("rain|backup|cancel(?:led)?|postpone"), "What is the plan for rain, or if the event is cancelled?"),
      safety, item("record", "Photos and video", L, word("photos?|video|photographers?"), "Do you need photos and video of the event?", "yes_no"), approver,
    ],
  },
  education: {
    names: "(?:online |offline |short |certificate |video |crash |training )*courses?(?: (?:creation|design|content))?|curriculum(?: design)?|syllabus|e-?learning (?:modules?|content|platforms?|projects?)|(?:school|education|literacy|scholarship|digital literacy) (?:projects?|programmes?|programs?)|lesson plans?|study material",
    built: "(?:new |primary |play |coaching |training |digital |skill )*(?:schools?|colleges?|universit(?:y|ies)|institutes?|coaching cent(?:re|er)s?|librar(?:y|ies)|classrooms?|science labs?)",
    hints: "curriculum|syllabus|students?|teachers?|lessons?|e-?learning",
    parts: "quiz(?:zes)?(?: after every lesson)?|certificates?|assignments?|homework|(?:live|recorded) (?:classes|lectures|sessions)|(?:video )?lessons?|(?:practice |mock )?tests?|exams?|notes|workbooks?|worksheets?|(?:doubt|question)[- ](?:clearing )?sessions?|progress (?:reports?|tracking)|teacher training|(?:computer|science) labs?|library|playground|hostel|school bus(?:es)?|transport|scholarships?|smart (?:boards?|classes)|discussion forum|subtitles?|projects?|parent (?:app|meetings?)",
    items: [
      people("Learners", "Who will learn, and how many people?", "students?|learners?|children|kids|teachers?|beginners?"),
      item("topics", "Topics", D, word("topics?|subjects?|about|syllabus|chapters?"), "Which topics must be covered, and to what level?"),
      item("goal", "Goal", I, word("goal|able to|learn"), "What should learners be able to do at the end?", "text", "objective"), timeline, budget,
      item("format", "Format", D, word("online|offline|classroom|videos?|live|recorded"), "Should it be online, in a classroom or both?", ["Online", "In a classroom", "Both"]),
      item("length", "Length", I, word("lessons?|hours?|weeks?|modules?"), "How many lessons or hours should it have?", "text", "size_count"),
      item("teacher", "Who teaches", I, word("teachers?|instructors?|experts?|faculty"), "Who teaches or records the lessons?", TEAM),
      item("language", "Language", I, word("hindi|english|marathi|tamil|languages?"), "In which languages should it be?"),
      approvals("Does it need approval from a board, a university or the government?"),
      item("rights", "Who owns the material", I, word("copyright|owns?|rights"), "Who owns the lessons, and may they be used again?"),
      item("price", "Fees", L, word("fees?|free|paid|price"), "Will learners pay, and how much?"), measure("How will you check that people have learned it?"),
    ],
  },
  social_impact: {
    names: "(?:ngo|csr|charity|social impact|community|rural development|women empowerment|livelihood|tree plantation|plantation|clean(?:liness)?|drinking water|nutrition|relief|rehabilitation|research|scientific|environment(?:al)?|wildlife|animal welfare|child(?:ren)?|youth)(?: [\\p{L}]+){0,2} (?:projects?|programmes?|programs?|drives?|initiatives?|stud(?:y|ies)|campaigns?|missions?)|research (?:papers?|stud(?:y|ies)|projects?|proposals?)|(?:blood donation|fundraising|tree plantation) (?:camps?|drives?|campaigns?)|clinical (?:trials?|stud(?:y|ies))",
    hints: "ngo|csr|volunteers?|beneficiar(?:y|ies)|donors?|villages|research",
    parts: "water filters?|toilets?|(?:training|classes|jobs?|loans?|health check-?ups?) for [\\p{L}]+(?: [\\p{L}]+)?|health check-?ups?|(?:free )?(?:medicines?|meals?|books?|uniforms?|seeds?|blankets?)|tree plant(?:ing|ation)|awareness (?:sessions?|drives?|camps?)|volunteers?|field (?:visits?|surveys?|work)|(?:baseline )?surveys?|interviews?|lab tests?|data collection|(?:final |impact |monthly )?reports?|research paper|self[- ]help groups?|skill training|scholarships?|shelters?|sanitary pads?|solar lamps?|helpline",
    items: [
      people("Who it helps", "Who should it help, and how many people?", "people|families|women|children|farmers?|villagers?|patients?|animals?"),
      item("location", "Places", D, word("villages?|districts?|states?|cit(?:y|ies)|slums?"), "In which exact places will the work happen?"),
      item("goal", "Main goal", D, word("goal|aim|objective"), "What should be different when the project ends?", "text", "objective"), timeline, budget, funding,
      item("partners", "Partners", I, word("partners?|government|panchayat|universit(?:y|ies)"), "Which partners take part, and what does each one do?"),
      approvals("Which permissions or ethics approval are needed?"),
      item("consent", "Consent and privacy", I, word("consent|privacy|ethic(?:s|al)"), "How will people agree to take part, and how is their data protected?"),
      item("team", "Field team", I, word("volunteers?|field (?:team|staff|workers?)"), "Who works in the field, and who trains them?"),
      measure("Which numbers will show the effect, and who checks them?"), item("reporting", "Reports to funders", I, word("reports?|utili[sz]ation"), "Which reports do the funders need, and how often?"),
      item("after", "After the funding ends", I, word("sustain\\w*|long[- ]term"), "Who keeps it going when the funding ends?", "text", "maintenance"),
    ],
  },
};
function vendorItem() { return item("vendors", "Contractors", I, word("vendors?|contractors?"), "Who chooses and pays the contractors?", TEAM); }

export const DOMAIN_TYPES = Object.keys(DOMAINS) as ProjectDomain[];
export const isDomain = (type: string): type is ProjectDomain => Object.hasOwn(DOMAINS, type);

/** In "a website for our hospital" the hospital is only the background, so it is not something to make. */
const BACKGROUND = /(?:^|[^\p{L}])(?:[Ff]or|[Ff]rom|[Oo]f|[Aa]bout|[Ii]n|[Aa]t|[Dd]uring|[Nn]ear|[Bb]efore|[Aa]fter|[Bb]y|[Ii]nside|[Oo]utside)(?:\s+(?:a|an|the|our|my|your|this|that|new|small|big|local|upcoming|annual|next|\p{Lu}\p{L}+))*\s*$/u;
/** "We sell solar panels" and "I run a marketing agency" say who the client is. */
const WHO_THEY_ARE = /\b(?:we|i|who|company|business)(?:\s+(?:already|also|currently))?\s+(?:(?:sell|run|own|manufacture|provide|offer|have|supply|install|deal in|work in|work on)|(?:are|am)\s+(?:a|an|the))(?:\s+(?!(?:need|want|and)\b)[\p{L}\d-]+){0,4}\s*$/iu;
/** "Looking for a contractor" and "a plan for a product launch" do ask for it. */
const ASKED_FOR = /(?:look(?:ing)?|plans?|help|proposals?|quotes?|quotation|tender|consultants?|partners?|agency|support|strategy|design|roadmap|team|need|responsible)\s+for(?:\s+[\p{L}]+){0,3}\s*$/iu;
const MAKE = /\b(?:build|construct|set(?:ting)?[- ]?up|develop|open|plan|design|need|want|create|establish|renovate|expand|upgrade|rebuild|redevelop|make|start|organi[sz]e|arrange|host|hold|conduct|run|implement|install|roll out|move to|migrate to|switch to|repair|fix|widen|resurface|pave|renovating|building|constructing|planning|opening|organi[sz]ing|developing|relocate|new)\b(?:\s+(?!(?:for|of|to|in|at|near|from|with|on|about|by|and|website|app|logo|video)\b)[\p{L}\d,'\u2019-]+){0,5}\s*$/iu;
const WANTED_AFTER = /^[^.,!?\n]{0,40}\b(?:is needed|needs? to be (?:built|made)|to be (?:built|made|constructed)|should be (?:built|ready|constructed)|banan?a|banwana|banani|chah?iye|construction)\b/iu;
/** "hospital website", "factory owner": the word only describes something else. */
const OTHER_THING = /^(?:['\u2019]s)?[ -](?:web ?sites?|sites?|apps?|applications?|logos?|videos?|brochures?|posters?|banners?|flyers?|cards?|photos?|reels?|posts?|management (?:system|software|app)|software|system|portals?|owners?|staff|workers?|supplies|invit(?:e|es|ation|ations)|names?|visit|booking|highlights?|footage|photographers?|photography|photoshoot|articles?|blogs?)\b/iu;

const NAMES = DOMAIN_TYPES.map((type) => ({ type, names: word(DOMAINS[type].names, "giu"), built: DOMAINS[type].built ? word(DOMAINS[type].built!, "giu") : null, hints: word(DOMAINS[type].hints), parts: word("(?:\\d+ |two |three |four |five |six )?(?:" + DOMAINS[type].parts + ")", "giu") }));
export interface Hit { type: ProjectDomain; start: number; end: number; quote: string; }

/** What the client wants made, for the larger kinds of project. The longest name wins when two overlap. */
export function findDomains(text: string): Hit[] {
  const hits: Hit[] = [];
  for (const { type, names, built } of NAMES) for (const pattern of [names, built]) if (pattern) for (const m of text.matchAll(pattern)) {
    const before = text.slice(0, m.index), after = text.slice(m.index + m[0].length);
    if (OTHER_THING.test(after) || WHO_THEY_ARE.test(before) || (BACKGROUND.test(before) && !ASKED_FOR.test(before))) continue;
    if (pattern === built && !MAKE.test(before) && !WANTED_AFTER.test(after)) continue;
    hits.push({ type, start: m.index, end: m.index + m[0].length, quote: m[0] });
  }
  const best = hits.sort((a, b) => b.quote.length - a.quote.length || a.start - b.start);
  return best.filter((h, i) => !best.slice(0, i).some((o) => h.start < o.end && h.end > o.start)).sort((a, b) => a.start - b.start);
}
export const hintDomain = (text: string): ProjectDomain | undefined => NAMES.find((n) => n.hints.test(text))?.type;
export const partsOf = (type: ProjectDomain) => NAMES.find((n) => n.type === type)!.parts;
