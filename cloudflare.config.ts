import { bindings, defineConfig, defineWorker } from "cf/config";

const isProduction = process.env.CLOUDFLARE_ENV === "production";

export default defineConfig({
  worker: defineWorker({
    name: isProduction ? "iron-and-ink-website" : "iron-and-ink-website-staging",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-16",
    workersDev: !isProduction,
    previewUrls: !isProduction,
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Server-only bindings/secrets (values provided by .dev.vars locally
      // or `npx cf workers secrets update` per Worker environment).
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
