import assert from "node:assert/strict";
import test from "node:test";
import {migrateEditorialCardPilot,PILOT_ID} from "../src/lib/server/editorial-card-pilot";
import {normalizeInlinePostMedia} from "../src/lib/post-inline-media";
import {previewFromPublication} from "../src/lib/internal-publication";
import {textKey} from "../src/lib/editions/text";
import type {SocialPost} from "../src/lib/types";
const pairs=[
 ["lily-ref-alcool","notes","bc9127c0-6e8f-42b9-a45d-b14a7c3c0e18"],
 ["lily-ref-psychiatrie","air","147fbf0c-69d4-431c-bec9-9e72657eff86"],
 ["lily-ref-six-semaines","notes","a72662ce-bb0e-4e8d-a5a7-e38b3f84dd72"],
 ["lily-ref-aller-bien","notes","61c5f1bc-9d77-4ac4-83d9-ff3bb1d30003"]
] as const;
function fixture(){
 const targets=pairs.map(([,universe,id])=>({id,universe,visible:true,title:{fr:"Titre",en:"Title"},description:{fr:"Texte",en:"Text"},category:"Réflexion humaine"} as SocialPost));
 const htmlCard='<blockquote class="rich-link-card"><a href="https://patrickroziel.com/notes/'+pairs[3][2]+'">Ancienne carte</a></blockquote>';
 const body=(text:string)=>'<p>'+text+'</p><p>[[MEDIA:lily-ref-alcool]]</p><p>[[MEDIA:lily-ref-psychiatrie]]</p>'+htmlCard+'<p>[[MEDIA:lily-ref-six-semaines]]</p><p>Fin</p>';
 const fr=body("Paragraphe");
 const en=body("Paragraph");
 const post:SocialPost={youtubeUrl:null,fileUrl:null,fileKind:null,fileName:null,tags:[],order:0,id:PILOT_ID,visible:true,title:{fr:"Original",en:"Original"},date:"2026-12-01",description:{fr,en},englishSources:{description:textKey(fr)},inlineMedia:pairs.slice(0,3).map(([id,section,target])=>({id,type:"text",title:"Old title",body:'<p><a href="/'+section+'/'+target+'">Lire</a></p>',format:"rich"}))};
 return {post,targets,htmlCard};
}
test("pilot preserves prose, positions, stable IDs and reviewed translation",()=>{
 const {post,targets,htmlCard}=fixture();
 const original=structuredClone(post);
 const migrated=migrateEditorialCardPilot(post,targets);
 assert.notEqual(migrated,post);
 assert.deepEqual(post,original);
 assert.equal(migrated.date,post.date);
 assert.equal(migrated.id,post.id);
 const body=post.description as {fr:string;en:string};
 assert.deepEqual(migrated.description,{fr:body.fr.replace(htmlCard,"<p>[[MEDIA:lily-ref-aller-bien]]</p>"),en:body.en.replace(htmlCard,"<p>[[MEDIA:lily-ref-aller-bien]]</p>")});
 assert.equal(migrated.englishSources?.description,textKey((migrated.description as {fr:string}).fr));
 assert.equal(migrated.inlineMedia?.length,4);
 assert.deepEqual(normalizeInlinePostMedia(migrated.inlineMedia),migrated.inlineMedia);
 assert.equal(migrateEditorialCardPilot(migrated,targets),migrated);
});
test("pilot refuses incomplete or ambiguous references",()=>{
 const {post,targets}=fixture();
 assert.equal(migrateEditorialCardPilot(post,targets.slice(1)),post);
 const ambiguous={...post,description:{fr:"<p>No card</p>",en:"<p>No card</p>"}};
 assert.equal(migrateEditorialCardPilot(ambiguous,targets),ambiguous);
});
test("target title is resolved dynamically, not from stale card copy",()=>{
 const {post,targets}=fixture();
 const migrated=migrateEditorialCardPilot(post,targets);
 const card=migrated.inlineMedia?.[0];
 assert.ok(card?.type==="text"&&card.card);
 const target=targets.find(p=>p.id===card.card?.targetId)!;
 assert.equal(previewFromPublication(target,"en").title,"Title");
 assert.equal(previewFromPublication({...target,title:{fr:"Nouveau",en:"Updated"}},"en").title,"Updated");
 assert.equal(card.body,"");
});
