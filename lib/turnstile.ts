export const CLOUDFLARE_TEST_SECRET = "1x0000000000000000000000000000000AA";
export const CLOUDFLARE_TEST_SITEKEY = "1x00000000000000000000AA";

export interface TurnstileVerifyParams {
  token: string;
  secret: string;
  expectedHostnames: Set<string>;
  expectedAction?: string;
  remoteIp?: string;
  isProduction?: boolean;
  fetchImpl?: typeof fetch;
}

export interface TurnstileVerifyResult {
  ok: boolean;
  reason?: string;
  hostname?: string;
  action?: string;
}

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function parseAllowedHostnames(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function verifyTurnstileToken({
  token,
  secret,
  expectedHostnames,
  expectedAction,
  remoteIp,
  isProduction = process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test",
  fetchImpl = fetch,
}: TurnstileVerifyParams): Promise<TurnstileVerifyResult> {
  if (!token || token.length > 2048 || !secret || expectedHostnames.size === 0) {
    return { ok: false, reason: "misconfigured_or_empty_token" };
  }

  // Never allow Cloudflare's public dummy test secret in production.
  if (isProduction && secret === CLOUDFLARE_TEST_SECRET) {
    return { ok: false, reason: "test_secret_disallowed_in_production" };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      ...(remoteIp && remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const response = await fetchImpl(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });

    if (!response.ok) {
      return { ok: false, reason: `siteverify_http_${response.status}` };
    }

    const result = (await response.json()) as {
      success?: boolean;
      hostname?: string;
      action?: string;
      "error-codes"?: string[];
    };

    if (result.success !== true) {
      return {
        ok: false,
        reason: result["error-codes"]?.join(",") || "turnstile_failed",
      };
    }

    const hostname = (result.hostname ?? "").toLowerCase();
    const isLocalTestBypass =
      !isProduction && secret === CLOUDFLARE_TEST_SECRET && hostname === "example.com";

    if (!isLocalTestBypass && !expectedHostnames.has(hostname)) {
      return {
        ok: false,
        reason: `hostname_mismatch:${hostname || "empty"}`,
        hostname,
      };
    }

    // Cloudflare's dummy test secret returns example.com without echoing action.
    if (expectedAction) {
      const actionMissingInLocalTest = isLocalTestBypass && !result.action;
      if (!actionMissingInLocalTest && result.action !== expectedAction) {
        return {
          ok: false,
          reason: `action_mismatch:${result.action || "empty"}`,
          action: result.action,
        };
      }
    }

    return { ok: true, hostname, action: result.action };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "siteverify_network_error",
    };
  }
}
