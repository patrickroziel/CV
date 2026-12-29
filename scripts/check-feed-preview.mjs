import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
// Isolate the ordinary Notes branch. The edition resolver is the real getL.
const source = path => readFileSync(new URL("../src/lib/"+path+".ts",import.meta.url),"utf8");
const getL = source("i18n-content").match(/export function getL\([\s\S]*?\n\}/)[0];
const code = stripTypeScriptTypes(getL+"\n"+source("server/feed-preview").replace(/^import .*$/gm,""));
const {feedPreview} = await import("data:text/javascript,"+encodeURIComponent(
  'const LOCALES=["fr","en","pl","es"], coercePostCategory=p=>p.category;\n'+code));
delete process.env.SAFARI_LAB_FR;
process.env.SAFARI_LAB_LOCALES="fr,en-US,es,pl";
process.env.MODULAR_RENDER="sandbox-v2";
process.env.VERCEL_ENV="preview";
const post=Object.freeze({description:Object.freeze({fr:"bonjour",en:"hello",es:"non validé"}),id:"1"});
assert.equal(feedPreview(post,"fr","fr").description,"bonjour");
assert.equal(feedPreview(post,"en","en-US").description,"hello");
assert.equal(feedPreview(post,"fr","es").description,"bonjour");
assert.equal(feedPreview({...post,description:"hola"},"fr","es").description,"hola");
assert.equal(feedPreview(post,"fr","pl").description,"bonjour");
assert.equal(feedPreview({description:{fr:"seul"}},"en","en-US").description,"seul");
assert.equal(feedPreview(post,"fr","unknown"),post);
delete process.env.MODULAR_RENDER;
assert.equal(feedPreview(post,"fr","fr"),post);
process.env.MODULAR_RENDER="sandbox-v2";
process.env.VERCEL_ENV="production";
assert.equal(feedPreview(post,"fr","fr"),post);
console.log("Notes preview isolation and fallback OK");
