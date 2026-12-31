// Field options and validation shared by the form (browser) and the API (server).

export const BUCKET = "koya-proposal-documents";
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES = 10;

export const CURRENCIES = [
  ["NGN", "Nigerian Naira"], ["USD", "US Dollar"], ["GBP", "British Pound"], ["EUR", "Euro"],
  ["CAD", "Canadian Dollar"], ["AUD", "Australian Dollar"], ["ZAR", "South African Rand"],
  ["KES", "Kenyan Shilling"], ["GHS", "Ghanaian Cedi"], ["AED", "UAE Dirham"], ["INR", "Indian Rupee"],
  ["JPY", "Japanese Yen"], ["KRW", "South Korean Won"], ["CNY", "Chinese Yuan"],
] as const;

// Names are fixed here because Intl.DisplayNames differs between server and browser.
export const COUNTRIES = [
  ["AU", "Australia"], ["BE", "Belgium"], ["BR", "Brazil"], ["CM", "Cameroon"],
  ["CA", "Canada"], ["CN", "China"], ["CI", "Côte d’Ivoire"], ["DK", "Denmark"],
  ["EG", "Egypt"], ["ET", "Ethiopia"], ["FR", "France"], ["DE", "Germany"],
  ["GH", "Ghana"], ["IN", "India"], ["IE", "Ireland"], ["IT", "Italy"],
  ["JP", "Japan"], ["KE", "Kenya"], ["MX", "Mexico"], ["MA", "Morocco"],
  ["NL", "Netherlands"], ["NZ", "New Zealand"], ["NG", "Nigeria"], ["NO", "Norway"],
  ["PL", "Poland"], ["PT", "Portugal"], ["QA", "Qatar"], ["RW", "Rwanda"],
  ["SA", "Saudi Arabia"], ["SN", "Senegal"], ["SG", "Singapore"], ["ZA", "South Africa"],
  ["KR", "South Korea"], ["ES", "Spain"], ["SE", "Sweden"], ["CH", "Switzerland"],
  ["TZ", "Tanzania"], ["UG", "Uganda"], ["AE", "United Arab Emirates"], ["GB", "United Kingdom"],
  ["US", "United States"],
] as const;

export const INDUSTRIES = [
  "Professional Services", "Financial Services", "Technology", "Healthcare", "Education",
  "Manufacturing", "Retail & E-commerce", "Logistics & Transport", "Energy & Utilities",
  "Real Estate & Construction", "Media & Entertainment", "Hospitality", "Agriculture",
  "Government & Public Sector", "Non-profit", "Other",
] as const;

export const PRICING_MODELS = [
  ["FIXED", "Fixed price"], ["TIME_AND_MATERIALS", "Time and materials"],
  ["MILESTONE", "Milestone-based"], ["RETAINER", "Retainer"], ["PER_UNIT", "Per unit"],
] as const;

export const DOCUMENT_ROLES = [
  ["CLIENT_REQUIREMENTS", "Client requirements"], ["PREFERRED_TEMPLATE", "Preferred template"],
  ["PREVIOUS_PROPOSAL", "Previous proposal you liked"], ["DISCOVERY_NOTES", "Discovery call notes"],
  ["OTHER_SUPPORTING", "Other supporting document"],
] as const;

export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

export const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export type Service = { name: string; description: string; quantity: number; unit: string };
export type DocumentMeta = { original_filename: string; file_size_bytes: number; declared_role: string };

export type ProposalInput = {
  salesperson_name: string;
  salesperson_company: string;
  client_name: string;
  client_email: string;
  client_job_title: string | null;
  company_name: string;
  company_website: string | null;
  industry: string;
  client_country: string;
  discovery_call_conducted: boolean | null;
  call_date: string | null;
  project_title: string;
  project_summary: string;
  client_requirements: string;
  current_solution: string | null;
  project_scope: string;
  client_goals: string;
  desired_improvements: string | null;
  known_constraints: string | null;
  additional_notes: string | null;
  recommended_services: Service[];
  deliverables: string[];
  proposed_timeline: string;
  estimated_start_date: string | null;
  estimated_end_date: string | null;
  out_of_scope: string[];
  dependencies: string[];
  assumptions: string[];
  currency: string;
  estimated_price: number | null;
  pricing_model: string;
  payment_terms: string;
  pricing_notes: string | null;
  proposal_validity_days: number | null;
  proposal_deadline: string | null;
  submission_confirmed: boolean;
};

export type Errors = Record<string, string>;

const REQUIRED_TEXT = [
  "salesperson_name", "salesperson_company", "client_name", "client_email", "company_name", "industry", "client_country",
  "project_title", "project_summary", "client_requirements", "project_scope", "client_goals",
  "proposed_timeline", "currency", "pricing_model", "payment_terms",
] as const;

const OPTIONAL_TEXT = [
  "client_job_title", "company_website", "call_date", "current_solution",
  "desired_improvements", "known_constraints", "additional_notes", "estimated_start_date",
  "estimated_end_date", "pricing_notes", "proposal_deadline",
] as const;

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 10000) : "");
const list = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean).slice(0, 50) : []);
const num = (v: unknown) => (v === null || v === "" || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

/** Trims and normalises untrusted input, then reports every problem keyed by field name. */
export function parseProposal(raw: unknown): { data: ProposalInput; errors: Errors } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const errors: Errors = {};
  const data = {} as Record<string, unknown>;

  for (const key of REQUIRED_TEXT) {
    data[key] = text(r[key]);
    if (!data[key]) errors[key] = "Required.";
  }
  for (const key of OPTIONAL_TEXT) data[key] = text(r[key]) || null;
  for (const key of ["deliverables", "out_of_scope", "dependencies", "assumptions"]) data[key] = list(r[key]);

  data.discovery_call_conducted = typeof r.discovery_call_conducted === "boolean" ? r.discovery_call_conducted : null;
  data.submission_confirmed = r.submission_confirmed === true;
  data.estimated_price = num(r.estimated_price);
  data.proposal_validity_days = num(r.proposal_validity_days);
  data.recommended_services = (Array.isArray(r.recommended_services) ? r.recommended_services : [])
    .slice(0, 50)
    .map((s) => ({ name: text(s?.name), description: text(s?.description), quantity: num(s?.quantity) ?? 0, unit: text(s?.unit) }))
    .filter((s) => s.name || s.description);

  const d = data as unknown as ProposalInput;

  if (d.client_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.client_email)) errors.client_email = "Enter a valid email address.";
  if (d.company_website && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(d.company_website)) errors.company_website = "Start with http:// or https://";
  if (d.client_country && !COUNTRIES.some(([code]) => code === d.client_country)) errors.client_country = "Choose a country.";
  if (d.industry && !(INDUSTRIES as readonly string[]).includes(d.industry)) errors.industry = "Choose an industry.";
  if (d.currency && !CURRENCIES.some(([c]) => c === d.currency)) errors.currency = "Choose a currency.";
  if (d.pricing_model && !PRICING_MODELS.some(([m]) => m === d.pricing_model)) errors.pricing_model = "Choose a pricing model.";

  if (d.discovery_call_conducted === null) errors.discovery_call_conducted = "Choose yes or no.";
  if (d.discovery_call_conducted === false) d.call_date = null;
  if (d.discovery_call_conducted && !d.call_date) errors.call_date = "Required when a call was held.";

  for (const key of ["call_date", "estimated_start_date", "estimated_end_date"] as const) {
    if (d[key] && !isDate(d[key]!)) errors[key] = "Enter a valid date.";
  }
  // 14 hours of leeway so "today" is accepted in every timezone.
  const latestToday = new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10);
  if (d.call_date && !errors.call_date && d.call_date > latestToday) errors.call_date = "Call date cannot be in the future.";
  if (d.estimated_start_date && d.estimated_end_date && d.estimated_end_date < d.estimated_start_date) {
    errors.estimated_end_date = "End date is before the start date.";
  }
  if (d.proposal_deadline) {
    const time = Date.parse(d.proposal_deadline);
    if (Number.isNaN(time)) errors.proposal_deadline = "Enter a valid date and time.";
    else if (time < Date.now()) errors.proposal_deadline = "Deadline must be in the future.";
    else d.proposal_deadline = new Date(time).toISOString();
  }

  if (!d.recommended_services.length) errors.recommended_services = "Add at least one service.";
  else if (d.recommended_services.some((s) => !s.name || !s.description || !(s.quantity > 0) || !s.unit)) {
    errors.recommended_services = "Each service needs a name, description, quantity above 0 and unit.";
  }
  if (!d.deliverables.length) errors.deliverables = "Add at least one deliverable.";

  if (d.estimated_price === null) errors.estimated_price = "Required.";
  else if (d.estimated_price <= 0 || d.estimated_price >= 1e12) errors.estimated_price = "Enter an amount above 0.";
  const days = d.proposal_validity_days;
  if (days === null || !Number.isInteger(days) || days < 1 || days > 365) errors.proposal_validity_days = "Whole number from 1 to 365.";
  if (!d.submission_confirmed) errors.submission_confirmed = "Confirm the details before submitting.";

  return { data: d, errors };
}

export function parseDocuments(raw: unknown): { documents: DocumentMeta[]; error?: string } {
  if (!Array.isArray(raw)) return { documents: [] };
  if (raw.length > MAX_FILES) return { documents: [], error: `Attach at most ${MAX_FILES} files.` };
  const documents: DocumentMeta[] = [];
  for (const item of raw) {
    const name = text(item?.original_filename).slice(0, 255);
    const size = num(item?.file_size_bytes);
    const role = text(item?.declared_role);
    if (!Object.hasOwn(FILE_TYPES, extensionOf(name))) return { documents: [], error: `${name || "A file"}: file type not supported.` };
    if (!size || size > MAX_FILE_BYTES) return { documents: [], error: `${name}: must be between 1 byte and 25 MB.` };
    if (!DOCUMENT_ROLES.some(([r]) => r === role)) return { documents: [], error: `${name}: choose what this file is.` };
    documents.push({ original_filename: name, file_size_bytes: size, declared_role: role });
  }
  return { documents };
}
