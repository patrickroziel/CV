// Generate browser-compatible, static derivatives from isolated copies only.
import { readFileSync, mkdirSync, mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";
import assert from "node:assert/strict";

const files = JSON.parse(readFileSync("src/lib/staging-public-images.json", "utf8"));
assert.ok(Array.isArray(files) && files.length <= 100 && new Set(files).size === files.length);
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
assert.equal(config.name, "patrickroziel-staging");
assert.equal(config.workers_dev, false);
const dir = mkdtempSync(join(tmpdir(), "staging-public-images-"));
let total = 0;
for (const name of files) {
  assert.match(name, /^[a-zA-Z0-9._-]+\.(?:jpe?g|png)$/i);
  assert.ok(!name.includes(".."));
  const input = join(dir, name);
  const remote = "patrickroziel-staging-cache/preview-public-images/" + name;
  const r = spawnSync("node_modules/.bin/wrangler", ["r2","object","get",remote,"--file",input,"--remote"], {stdio:"inherit"});
  if (r.status !== 0) throw new Error("Missing isolated image: " + name);
  assert.ok(statSync(input).size <= 6_000_000);
  const out = join("public", "_preview-media", "v1", name);
  mkdirSync(out, {recursive:true});
  for (const width of [640,828,1080,1200,1600]) {
    const path = join(out, width + ".jpg");
    const result = await sharp(input, {failOn:"error", limitInputPixels:80_000_000})
      .rotate().resize({width,withoutEnlargement:true}).flatten({background:"#ffffff"})
      .jpeg({quality:75,mozjpeg:true}).toFile(path);
    assert.ok(result.width <= width && result.size > 0);
    total += result.size;
  }
}
console.log("STAGING_IMAGE_VARIANTS_OK", files.length * 5, "bytes", total);
