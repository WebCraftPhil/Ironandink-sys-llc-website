import { getCampaignAttribution } from "./analytics";
import type { LeadSubmissionInput } from "./lead-schema";

export function serializeLeadSubmission(input: Omit<LeadSubmissionInput, "utm_source" | "utm_medium" | "utm_campaign">): string {
  return JSON.stringify({ ...input, ...getCampaignAttribution() });
}
