export interface TurnstileVerifyParams {
  token: string;
  secret: string;
  expectedHostnames: Set<string>;
  expectedAction?: string;
  remoteIp?: string;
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
  fetchImpl = fetch,
}: TurnstileVerifyParams): Promise<TurnstileVerifyResult> {
  if (!token || token.length > 2048 || !secret || expectedHostnames.size === 0) {
    return { ok: false, reason: "misconfigured_or_empty_token" };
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
    // Cloudflare's dummy test key returns hostname "example.com" in test mode;
    // require exact match against configured TURNSTILE_HOSTNAMES.
    if (!expectedHostnames.has(hostname)) {
      return {
        ok: false,
        reason: `hostname_mismatch:${hostname || "empty"}`,
        hostname,
      };
    }

    if (expectedAction && result.action !== expectedAction) {
      return {
        ok: false,
        reason: `action_mismatch:${result.action || "empty"}`,
        action: result.action,
      };
    }

    return { ok: true, hostname, action: result.action };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "siteverify_network_error",
    };
  }
}
