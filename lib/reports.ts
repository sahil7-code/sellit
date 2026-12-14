// Report reasons for listings. Kept in one place so the form, the server
// action and the database CHECK constraint all use the same values.

export const REPORT_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "fake", label: "Fake listing" },
  { value: "prohibited", label: "Prohibited item" },
  { value: "other", label: "Other" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

const REPORT_REASON_VALUES = new Set<string>(REPORT_REASONS.map((reason) => reason.value));

export function isReportReason(value: string): value is ReportReason {
  return REPORT_REASON_VALUES.has(value);
}
