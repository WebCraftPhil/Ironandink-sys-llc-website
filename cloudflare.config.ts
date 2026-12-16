import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "iron-and-ink-website",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-16",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Server-only bindings/secrets (values provided by Wrangler .dev.vars/local secrets
      // or `wrangler secret put` in deployed environments). NEXT_PUBLIC_* are build-time only.
      SUPABASE_URL: bindings.secret(),
      SUPABASE_SERVICE_ROLE_KEY: bindings.secret(),
      N8N_WEBHOOK_URL: bindings.secret(),
      N8N_WEBHOOK_AUTH_HEADER: bindings.secret(),
      N8N_WEBHOOK_SECRET: bindings.secret(),
      TURNSTILE_SECRET: bindings.secret(),
      TURNSTILE_HOSTNAMES: bindings.secret(),
      CRON_SECRET: bindings.secret(),
    },
  }),
});
