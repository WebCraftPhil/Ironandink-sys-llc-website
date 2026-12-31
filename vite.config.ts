import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  // Fail closed for local/staging builds; production deploy already sets CLOUDFLARE_ENV.
  define: { __IRONINK_INDEXABLE__: JSON.stringify(process.env.CLOUDFLARE_ENV === "production") },
  // Rotate previously negative-cached chunk URLs while retaining content hashes.
  // Keep entry and lazy chunk names in vinext's static asset directory.
  environments: {
    client: {
      build: {
        rollupOptions: {
          output: {
            entryFileNames: "_next/static/chunks/r2-[hash].js",
            chunkFileNames: "_next/static/chunks/r2-[hash].js",
          },
        },
      },
    },
  },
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
