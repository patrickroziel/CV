// Fail closed before any remote deployment from this staging branch.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
assert.equal(config.name, "patrickroziel-staging");
assert.equal(config.workers_dev, false);
assert.equal(config.preview_urls, false);
assert.ok(!config.route && !config.routes?.length, "No custom routes allowed");
assert.ok(!config.env, "Unexpected environment configuration");
assert.deepEqual(config.r2_buckets, [
  { binding: "NEXT_INC_CACHE_R2_BUCKET", bucket_name: "patrickroziel-staging-cache" },
]);
assert.deepEqual(config.d1_databases, [
  { binding: "NEXT_TAG_CACHE_D1", database_name: "patrickroziel-staging-tags", database_id: "911f35fb-ed39-4353-93bf-200c1d201704" },
]);
assert.deepEqual(config.services, [
  { binding: "WORKER_SELF_REFERENCE", service: "patrickroziel-staging" },
]);
assert.deepEqual(config.durable_objects?.bindings, [
  { name: "NEXT_CACHE_DO_QUEUE", class_name: "DOQueueHandler" },
]);
assert.deepEqual(config.vars, {
  R2_STORE_PREFIX: "patrick-roziel/sandbox/cloudflare-staging",
  EDITORIAL_BASE_URL: "https://patrickroziel-staging.patrickroziel.workers.dev",
  EDITORIAL_MCP_ENABLED: "false",
  EDITORIAL_WRITES_ENABLED: "false",
});
for (const name of ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_PUBLIC_URL", "EDITORIAL_CRYPTO_KEY", "BACKOFFICE_SESSION_SECRET", "BACKOFFICE_SLUG"]) {
  assert.ok(!process.env[name], "Unexpected production-sensitive environment variable: " + name);
}
console.log("STAGING_ISOLATION_OK");
