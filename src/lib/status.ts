// How database statuses are shown on the dashboard.

const GROUPS = {
  draft: { label: "Draft", dot: "bg-slate-400", pill: "bg-slate-100 text-slate-600", statuses: ["DRAFT"] },
  submitted: { label: "Submitted", dot: "bg-teal-500", pill: "bg-teal-50 text-teal-800", statuses: ["SUBMITTED"] },
  processing: { label: "Processing", dot: "bg-sky-500", pill: "bg-sky-50 text-sky-800", statuses: ["PROCESSING", "VALIDATED", "GENERATING"] },
  review: { label: "In review", dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800", statuses: ["READY_FOR_REVIEW"] },
  approved: { label: "Approved", dot: "bg-[#8a5a33]", pill: "bg-[#f3e9e0] text-[#6b3f1d]", statuses: ["APPROVED"] },
  sent: { label: "Sent", dot: "bg-green-600", pill: "bg-green-50 text-green-800", statuses: ["SENT"] },
  issues: { label: "Issues", dot: "bg-red-500", pill: "bg-red-50 text-red-700", statuses: ["FAILED", "CHANGES_REQUESTED"] },
  rejected: { label: "Rejected", dot: "bg-slate-500", pill: "bg-slate-100 text-slate-700", statuses: ["REJECTED"] },
};

export type Group = keyof typeof GROUPS;
export const FILTERS = Object.entries(GROUPS).map(([key, g]) => ({ key: key as Group, label: g.label }));

export function statusInfo(status: string) {
  const found = Object.entries(GROUPS).find(([, g]) => g.statuses.includes(status));
  return found ? { group: found[0] as Group, ...found[1] } : { group: "draft" as Group, ...GROUPS.draft, label: status };
}
