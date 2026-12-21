import assert from "node:assert/strict";
import { test } from "node:test";
import { r2Config } from "../src/lib/server/json-blob";

test("migration cannot use the production bucket even if credentials are present", () => {
  const keys = ["CLOUDFLARE_MIGRATION", "CLOUDFLARE_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_STORE_PREFIX"] as const;
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.CLOUDFLARE_MIGRATION = "1";
    process.env.CLOUDFLARE_ACCOUNT_ID = "test-account";
    process.env.R2_ACCESS_KEY_ID = "test-access";
    process.env.R2_SECRET_ACCESS_KEY = "test-secret";
    process.env.R2_STORE_PREFIX = "patrick-roziel/sandbox/cloudflare-migration-20261222";
    process.env.R2_BUCKET_NAME = "patrickroziel-media";
    assert.equal(r2Config(), null);
    process.env.R2_BUCKET_NAME = "patrickroziel-staging-content";
    assert.equal(r2Config()?.bucket, "patrickroziel-staging-content");
    process.env.R2_STORE_PREFIX = "patrick-roziel/stores";
    assert.equal(r2Config(), null);
  } finally {
    for (const key of keys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
