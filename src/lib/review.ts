// Rules shared by the review page and its API.

export type Section = { id: string; section_key: string; position: number; title: string; content: string; version: number };
export type Job = { id: string; section_id: string | null; type: string; status: string; error_code: string | null; error_message: string | null };

export const EDITABLE = ["READY_FOR_REVIEW", "APPROVED"];

/** AI never rewrites figures or dates, so these sections are edit-only. */
export const canRevise = (key: string) => !/pric|timeline|invest/i.test(key);

/** The AI's cover block is replaced everywhere by the fixed heading (see proposalHeading). */
export const isCover = (key: string) => /^(title|cover)_block$/i.test(key);

/** Cover, introduction and sign-off blocks read as part of the document, without their own heading. */
export const hasHeading = (key: string) => !/^(title|cover)_block$|sign_?off|^introduction$/i.test(key);

const rank = (key: string) => (/sign_?off/i.test(key) ? 4 : /next_step/i.test(key) ? 3 : /pric|invest/i.test(key) ? 2 : /timeline/i.test(key) ? 1 : 0);
export const inReadingOrder = (sections: Section[]) => [...sections].sort((a, b) => rank(a.section_key) - rank(b.section_key) || a.position - b.position);

/** The approved proposal as an email: no headings, cover block or sign-off (the signature is added separately). */
export const sendText = (sections: Section[]) =>
  sections.filter((s) => !/^(title|cover)_block$|sign_?off/i.test(s.section_key))
    .map((s) => s.content.replace(/^(project scope|recommended approach):?\s*$\n*/gim, "").trim()).join("\n\n");

export const asPlainText = (sections: Section[]) =>
  sections.map((s) => (hasHeading(s.section_key) ? `${s.title}\n\n${s.content}` : s.content)).join("\n\n");
