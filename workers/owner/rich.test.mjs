import assert from "node:assert/strict";
import {renderRich} from "./rich.mjs";
const url="https://patrickroziel.com/api/editorial/assets/00000000-0000-4000-8000-000000000000/image.jpg";
const src={lang:"fr",meta:{inlineMedia:[{id:"text",type:"text",body:"<p>texte riche</p>"},{id:"music",type:"youtube",url:"https://www.youtube.com/watch?v=fixture"}]},
 edition:{title:"<script>title</script>",description:'<h2 onclick="x">Section</h2><p>[[NOTE:a]] [[NOTE:a]] [[MEDIA:text]] [[MEDIA:music]]</p><img src="'+url+'" onerror="x"><a href="javascript:evil()">x</a><script>alert()</script><iframe src="https://foreign.invalid"></iframe><svg onload="x"></svg><a href="https://example.com/">source</a>',
 explanatoryNotes:[{id:"a",body:"note <em>italique</em>",sourceUrl:"https://example.org/"}]}};
const {html,stats}=renderRich(src);
assert.equal(stats.notes,1);
assert.equal(stats.images,1);
assert.equal(stats.sections,1);
assert.equal(stats.media,2);
assert.equal(stats.unresolved,0);
assert.ok(html.includes(url)&&html.includes("<em>italique</em>")&&html.includes("texte riche"));
assert.doesNotMatch(html,/<script|onerror=|onclick=|javascript:|<svg|<iframe|foreign.invalid/);
for(const value of ["https://patrickroziel.com/admin","https://patrickroziel.com.evil.org/api/editorial/assets/","data:image/png;base64,abc","//evil.org/","/api/editorial/assets/../secret"]){
 const r=renderRich(src,{title:"X",body:'<img src="'+value+'">'});
 assert.equal(r.stats.images,0);
}
console.log("Rich text, image allowlist, links and footnotes OK");
const sample=renderRich({lang:"fr",edition:{title:"test",description:"[[MEDIA:g]]"},meta:{inlineMedia:[{id:"g",type:"carousel",items:[{type:"image",url},{type:"video",url:"https://media.patrickroziel.com/patrick-roziel/social/v.mp4"}]}]}});
assert.equal(sample.stats.unresolved,0);
assert.match(sample.html,/<figure><img.*<video controls preload="none"/);
const alias="/sandbox-media00000000000/api/editorial/assets/00000000-0000-0000-0000-000000000000/image.png";
const embedded=value=>renderRich(src,{title:"X",body:'<img src="'+value+'">'});
assert.ok(embedded(alias).html.includes("https://patrickroziel.com/api/editorial/assets/"));
for(const denied of ["https://example.org"+alias,alias+"?signature=test",alias.replace("0000/","0001/").replace("sandbox-media","unknown-")]){
 assert.equal(embedded(denied).stats.images,0);
}
