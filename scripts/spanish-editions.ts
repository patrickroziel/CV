import {readFileSync,writeFileSync} from "node:fs";
import {storedSpanish} from "../src/lib/stored-spanish";
import {languageUrl} from "../src/lib/editions/urls";
import {articleRoutes} from "../src/lib/seo-article-routes";
import type {SocialPost} from "../src/lib/types";
const posts:SocialPost[]=JSON.parse(readFileSync(".shadow/public.json","utf8")).socialPosts;
const routes=articleRoutes(posts);
const selections=posts.flatMap(p=>{
 const entry=storedSpanish(p);
 if(!entry)return [];
 return [{path:languageUrl((p.universe==="air"?"/air/":"/notes/")+p.id,"es",routes).split("?")[0],title:entry.title}];
});
writeFileSync(".shadow/spanish.json",JSON.stringify(selections));
console.log("Native Spanish editions",selections.length);
