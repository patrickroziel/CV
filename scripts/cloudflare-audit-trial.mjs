// Staging-only dependency remediation experiment. Does not push or deploy anything.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const before = JSON.parse(readFileSync("package-lock.json", "utf8"));
const manifest = readFileSync("package.json", "utf8");
const run = (args, allowNonzero = false) => {
  const result = spawnSync("npm", args, { stdio: "inherit" });
  if (result.error || result.signal || result.status === null || (!allowNonzero && result.status !== 0)) {
    throw new Error("npm " + args[0] + " failed");
  }
  return result.status;
};

const auditExit = run(["audit", "fix", "--package-lock-only", "--ignore-scripts", "--no-fund"], true);
console.log("AUDIT_FIX_EXIT", auditExit);
if (readFileSync("package.json", "utf8") !== manifest) throw new Error("Manifest changed; manual review required.");
const after = JSON.parse(readFileSync("package-lock.json", "utf8"));
if (before.lockfileVersion !== after.lockfileVersion) throw new Error("Lockfile format changed; manual review required.");
const changes = [...new Set([...Object.keys(before.packages), ...Object.keys(after.packages)])]
  .filter(key => JSON.stringify(before.packages[key]) !== JSON.stringify(after.packages[key]));
console.log("AUDIT_LOCK_CHANGE_COUNT", changes.length);
if (changes.length > 200) throw new Error("Too many lockfile changes for controlled review");
run(["ci", "--no-fund"]);
run(["audit", "--omit=dev"], true);

const lock = readFileSync("package-lock.json");
const hash = createHash("sha256").update(lock).digest("hex");
console.log("AUDIT_LOCK_SHA256", hash);
const audit = spawnSync("npm", ["audit", "--omit=dev", "--json"], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
if (audit.error || audit.signal || audit.status === null) throw new Error("Audit could not run");
const report = JSON.parse(audit.stdout);
const counts = report.metadata?.vulnerabilities;
if (!counts || counts.critical !== 0 || counts.high > 5 || counts.total > 8) throw new Error("Dependency audit regressed");
console.log("AUDIT_GATE_OK", JSON.stringify(counts));
// This object contains only the public dependency lockfile, not any application data or credentials.
const upload = spawnSync("node_modules/.bin/wrangler", ["r2", "object", "put", "patrickroziel-staging-cache/build-artifacts/package-lock-audit-2026-12-02.json", "--file", "package-lock.json", "--remote", "--content-type", "application/json"], { stdio: "inherit" });
if (upload.status !== 0) throw new Error("Exact lockfile transfer failed; do not deploy");
console.log("AUDIT_LOCK_ARTIFACT_UPLOADED");
