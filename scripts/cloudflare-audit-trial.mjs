// Staging-only dependency remediation experiment. Does not push or deploy anything.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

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
for (const key of changes) console.log("AUDIT_LOCK_DELTA " + JSON.stringify([key, after.packages[key] ?? null]));
console.log("AUDIT_LOCK_COMPLETE " + changes.length);
run(["ci", "--no-fund"]);
run(["audit", "--omit=dev"], true);
