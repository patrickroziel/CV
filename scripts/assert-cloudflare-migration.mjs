import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = JSON.parse(readFileSync("wrangler.migration.jsonc", "utf8"));
assert.equal(config.name, "patrickroziel-dynamic-sandbox");
assert.equal(config.main, ".open-next/worker.js");
assert.equal(config.assets?.directory, ".open-next/assets");
assert.ok(!config.route && !config.routes?.length, "No production routes allowed");
assert.deepEqual(config.services, [
  { binding: "WORKER_SELF_REFERENCE", service: "patrickroziel-dynamic-sandbox" },
]);
assert.deepEqual(config.vars, {
  CLOUDFLARE_MIGRATION: "1",
  VERCEL_ENV: "preview",
  R2_STORE_PREFIX: "patrick-roziel/sandbox/cloudflare-migration-20261222",
  EDITORIAL_MCP_ENABLED: "false",
  EDITORIAL_WRITES_ENABLED: "false",
});
assert.ok(!config.r2_buckets?.some((binding) => binding.bucket_name === "patrickroziel-media"));
for (const name of ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "EDITORIAL_CRYPTO_KEY", "BACKOFFICE_SESSION_SECRET", "BACKOFFICE_SLUG"]) {
  assert.ok(!process.env[name], `Unexpected sensitive build variable: ${name}`);
}
console.log("CLOUDFLARE_MIGRATION_ISOLATED");
