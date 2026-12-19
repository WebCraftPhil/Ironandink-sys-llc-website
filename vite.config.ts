import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  // Fail closed for local/staging builds; production deploy already sets CLOUDFLARE_ENV.
  define: { __IRONINK_INDEXABLE__: JSON.stringify(process.env.CLOUDFLARE_ENV === "production") },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
