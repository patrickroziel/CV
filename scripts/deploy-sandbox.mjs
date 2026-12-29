import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const config=JSON.parse(readFileSync("wrangler.dynamic.jsonc","utf8"));
if(config.name!=="patrickroziel-dynamic-sandbox"||config.routes||config.route)throw Error("Not sandbox");
const check=config.vars.VERIFY_LIVE;
if(["owner","visitors","continuity","grants"].includes(check))process.exit(0);
if(!["inspect","owner-mobile","readonly"].includes(check)){
 execFileSync("npx",["wrangler","deploy","--config","wrangler.dynamic.jsonc"],{stdio:"inherit"});
}
const minimal={PATH:process.env.PATH,HOME:process.env.HOME,CI:"1"};
execFileSync("npm",["install","--prefix",".shadow/browser","--ignore-scripts","--no-audit","--no-fund","@sparticuz/chromium@138.0.2"],{env:minimal,stdio:"inherit",timeout:90000});
for(const test of (check==="readonly"?["check-readonly-browser"]:check==="owner-mobile"?["check-owner-mobile"]:["inspect-scope","check-outage"]))execFileSync("node",["scripts/"+test+".mjs"],{env:{...minimal,AWS_EXECUTION_ENV:"AWS_Lambda_nodejs22.x"},stdio:"inherit",timeout:135000});
