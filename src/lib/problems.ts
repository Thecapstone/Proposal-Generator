// Turns processing_log codes (written by n8n) into something a salesperson can act on.

const PROBLEMS: Record<string, string> = {
  DOWNLOAD_FAILED: "A file could not be downloaded",
  UNSUPPORTED_FILE: "A file type is not supported, so it was skipped. Use PDF, DOCX, XLSX, CSV, TXT or MD",
  EXTRACTION_FAILED: "A file could not be opened (damaged or password-protected)",
  EMPTY_TEXT: "A file had no readable text (often a scanned PDF)",
  MISSING_REQUIRED_FIELD: "Required information is missing",
  INVALID_VALUE: "A form value is not valid",
  CALL_DATE_MISSING: "The call date is missing",
  DEADLINE_PASSED: "The deadline has passed",
  TRANSCRIPT_CONFLICT: "Your form and call notes disagree",
  AI_REQUEST_FAILED: "The AI service did not respond",
  AI_OUTPUT_INVALID: "The AI returned an unusable answer",
  AI_AUTH_FAILED: "The AI service rejected our key. Tell your administrator",
  GUIDE_GENERATION_FAILED: "The proposal outline could not be created",
  DATABASE_READ_FAILED: "The proposal could not be loaded",
  DATABASE_WRITE_FAILED: "Results could not be saved",
  PROCESSING_STUCK: "Processing stopped and did not finish",
};

// Temporary failures that are retried. Once a proposal has moved on, they are no longer news.
const PENDING = ["SUBMITTED", "PROCESSING", "CHANGES_REQUESTED", "FAILED"];

export type LogEntry = { code: string; severity: string; message: string | null };
export type Problem = { code: string; isError: boolean; title: string; detail: string };

export const problemTitle = (code: string) => PROBLEMS[code] ?? "Something went wrong during processing";

/** The logged message, cut to one short line. Raw JSON and HTML from failed requests are dropped. */
function short(message: string | null) {
  const line = (message ?? "").trim().split("\n")[0];
  if (/^[[{<]/.test(line)) return "";
  return line.length > 140 ? `${line.slice(0, 139).trimEnd()}…` : line;
}

export function problems(entries: LogEntry[], status: string): Problem[] {
  const seen = new Map<string, Problem>(); // retries log the same thing again
  for (const { code, severity, message } of entries) {
    const isError = severity === "ERROR";
    if (isError && !PENDING.includes(status)) continue;
    seen.set(`${code}|${message}`, { code, isError, title: problemTitle(code), detail: short(message) });
  }
  return [...seen.values()].sort((a, b) => Number(b.isError) - Number(a.isError));
}
