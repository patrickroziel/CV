import assert from "node:assert/strict";
import test from "node:test";
import { displayImageUrl, stagingImagePath, shrinkHostedImages } from "../src/lib/display-image";
const cover="https://media.patrickroziel.com/patrick-roziel/social/1793982949528-IMG_6704.jpg";
test("prepared public images select static JPEG size without request-time conversion",()=>{
  assert.equal(displayImageUrl(cover,256),"/_preview-media/v1/1793982949528-IMG_6704.jpg/640.jpg");
  assert.equal(displayImageUrl(cover,1600),"/_preview-media/v1/1793982949528-IMG_6704.jpg/1600.jpg");
  assert.equal(shrinkHostedImages('<img src="'+cover+'">'),'<img src="/_preview-media/v1/1793982949528-IMG_6704.jpg/1200.jpg">');
});
test("unknown, private, malformed and foreign paths never map to static assets",()=>{
  for(const u of ["https://media.patrickroziel.com/patrick-roziel/stores/portfolio.json","https://media.patrickroziel.com/patrick-roziel/social/unknown.jpg","https://media.patrickroziel.com/patrick-roziel/social/%2e%2e%2fsecret.jpg","https://media.patrickroziel.com/patrick-roziel/social/%XX","https://evil.example/1793982949528-IMG_6704.jpg"]) {
    assert.equal(stagingImagePath(u),null);
    assert.equal(displayImageUrl(u),u);
  }
});
