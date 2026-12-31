// The standard client email, from the Koya proposal template. Fixed wording; no AI.

export type EmailSource = Record<string, unknown> & { cleaned_data?: Record<string, unknown> | null };

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const items = (v: unknown) => (Array.isArray(v) ? v : []);
const bullets = (lines: string[]) => lines.filter(Boolean).map((line) => `- ${line}`).join("\n");

/** The fixed title lines at the top of the email and PDF: client, their role and company, then the title. */
export function proposalHeading(proposal: EmailSource) {
  const value = (key: string) => text(proposal.cleaned_data?.[key] || proposal[key]);
  return [
    `Proposal for ${value("client_name")}`,
    [value("client_job_title"), value("company_name")].filter(Boolean).join(", "),
    value("project_title"),
  ].filter(Boolean);
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text and HTML versions of an email; only the HTML one can show the heading bold and centred. */
export function withHeading(heading: string[], message: string) {
  const paragraphs = message.replace(/\r/g, "").split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");
  return {
    body: `${heading.join("\n")}\n\n${message}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5"><p style="text-align:center;font-weight:bold">${heading.map(escapeHtml).join("<br>")}</p>${paragraphs}</div>`,
  };
}

/** `approved` is the text of the approved sections, used for the text-only email. */
export function composeEmail(proposal: EmailSource, approved = "") {
  // Prefer the cleaned values; fall back to what was typed.
  const value = (key: string) => proposal.cleaned_data?.[key] || proposal[key];
  const call = text(value("call_date"));
  const callDate = call && new Date(`${call}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const goals = text(value("client_goals")).replace(/[.\s]+$/, "");
  const services = items(value("recommended_services")) as { name?: string; description?: string }[];
  const price = `${text(value("currency"))} ${Number(value("estimated_price")).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

  const signature = ["Warm regards,", text(value("salesperson_name")), text(value("salesperson_company"))].filter(Boolean).join("\n");

  // The template's headings and title block are left out: the email reads as a letter.
  const body = [
    `Dear ${text(value("client_name"))},`,
    `${callDate ? "Thank you for taking the time to speak with us. Based on our recent conversation, we have put together" : "We have put together"} this customized proposal to help ${text(value("company_name"))} address the following needs:`,
    text(value("client_requirements")),
    `We are excited about the opportunity to support you and believe this solution will help ${goals.charAt(0).toLowerCase()}${goals.slice(1)}.`,
    `Here is a high-level overview of what we are proposing for ${text(value("company_name"))}. The project scope is:`,
    text(value("project_scope")),
    "Our recommended approach is:",
    bullets(services.map((s) => [text(s.name), text(s.description)].filter(Boolean).join(": "))),
    "This approach has been designed to create impact while staying practical for your current systems, team capacity, and goals.",
    "You can expect the following key deliverables:",
    bullets(items(value("deliverables")).map(text)),
    `We estimate this project can be completed within ${text(value("proposed_timeline"))}. This includes implementation, testing, and feedback iteration.`,
    `The estimated cost for this engagement is ${price}. If your needs change during the project, we will work with you to adjust the scope and pricing.`,
    "If you are happy with this proposal, we will send over an agreement to formalize the engagement and start the project. You can reach us with any questions.",
    "Looking forward to working together.",
    signature,
  ].join("\n\n");

  return {
    heading: proposalHeading(proposal),
    to: text(proposal.client_email),
    subject: `Proposal: ${text(value("project_title"))} for ${text(value("company_name"))}`,
    body,
    textBody: approved && `${approved}\n\n${signature}`,
  };
}
