import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const file = name => readFileSync(new URL("../src/lib/"+name+".ts",import.meta.url),"utf8");
const source=file("server/share-edition");
const js=stripTypeScriptTypes(file("stored-spanish").replace(/^import .*$/gm,"")+
  "\n"+source.slice(source.indexOf("export async function pageMetadata")));
const fixture=`
const SITE_ORIGIN="https://patrickroziel.com", editionRequest=()=>({locale:"fr",language:"es",path:"/notes/id"}),
cardFor=()=>({path:"/notes/id",kind:"notes",title:"Le sel",description:"FR"}),
editionData=()=>({socialPosts:[]}),articleRoutes=()=>({}),editionIndex=()=>new Map(),
languageUrl=(_,lang)=>lang==="es"?"/notes/salt?lang=es":lang==="fr"?"/fr/notes/sel":"/notes/salt",
getPublicNote=()=>post,plain=s=>s,excerpt=s=>s,cardHref=()=>"/image";
export const post={visible:true,title:{fr:"Le sel",es:"La sal"},description:{fr:"FR",es:"ES"}};
`;
const {pageMetadata,post}=await import("data:text/javascript,"+encodeURIComponent(fixture+js));
process.env.MODULAR_RENDER="sandbox-v2";
process.env.VERCEL_ENV="preview";
const m=await pageMetadata();
assert.equal(m.title,"La sal — Patrick Roziel");
assert.equal(m.description,"ES");
assert.equal(m.openGraph.locale,"es_ES");
assert.equal(m.alternates.canonical,SITE()+"/notes/salt?lang=es");
assert.equal(m.openGraph.url,m.alternates.canonical);
assert.equal(m.alternates.languages.es,m.alternates.canonical);
function SITE(){return "https://patrickroziel.com"}
post.contentHidden=true;
assert.equal((await pageMetadata()).alternates.languages.es,undefined);
post.contentHidden=false;
post.description.es="FR";
assert.equal((await pageMetadata()).alternates.languages.es,undefined);
post.description.es="ES";
process.env.VERCEL_ENV="production";
assert.equal((await pageMetadata()).alternates.canonical,SITE()+"/fr/notes/sel");
console.log("Spanish metadata and fallback OK");
