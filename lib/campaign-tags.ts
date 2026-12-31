// Campaign values are short non-personal slugs; reject, rather than truncate, invalid input.
export function cleanCampaign(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._~+-]{0,99}$/.test(value) ? value : undefined;
}
