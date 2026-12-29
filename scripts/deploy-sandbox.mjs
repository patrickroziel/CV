import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const config=JSON.parse(readFileSync("wrangler.dynamic.jsonc","utf8"));
if(config.name!=="patrickroziel-dynamic-sandbox"||config.routes||config.route)throw Error("Not sandbox");
const check=config.vars.VERIFY_LIVE;
if(["owner","visitors","continuity","grants"].includes(check))process.exit(0);
if(!["inspect","owner-mobile","readonly"].includes(check)){
 execFileSync("npx",["wrangler","deploy","--config","wrangler.dynamic.jsonc"],{stdio:"inherit"});
}
if(check==="extended"){
 try{execFileSync("node",["scripts/check-readonly.mjs"],{stdio:"inherit",env:{PATH:process.env.PATH,NODE_OPTIONS:"--require="+process.cwd()+"/scripts/no-vercel.cjs"},timeout:190000})}catch{process.exitCode=1}
}
const minimal={PATH:process.env.PATH,HOME:process.env.HOME,CI:"1"};
execFileSync("npm",["install","--prefix",".shadow/browser","--ignore-scripts","--no-audit","--no-fund","@sparticuz/chromium@138.0.2"],{env:minimal,stdio:"inherit",timeout:90000});
for(const test of (["readonly","extended"].includes(check)?["check-readonly-browser"]:check==="owner-mobile"?["check-owner-mobile"]:["inspect-scope","check-outage"]))execFileSync("node",["scripts/"+test+".mjs"],{env:{...minimal,EXPECT_RELEASE:check==="extended"?JSON.parse(readFileSync(".dynamic-pages/release.json","utf8")).commit:undefined,AWS_EXECUTION_ENV:"AWS_Lambda_nodejs22.x"},stdio:"inherit",timeout:135000});
