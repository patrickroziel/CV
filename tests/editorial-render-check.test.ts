import test from "node:test";
import assert from "node:assert/strict";
import { articleBodyId } from "../src/lib/article-parts";
import { checkRenderedArticle } from "../src/lib/server/editorial/render-check";
import type { SocialPost } from "../src/lib/types";

const id="a4c26d00-73ba-4a63-8cfe-202612120109";
const post={
 id,universe:"air",title:{fr:"Titre français",en:"English title"},
 description:{fr:"<p>Opening paragraph with enough visible words to validate article output.</p><h2 class=\"air-part-title\">Section française</h2><p>[[NOTE:note_12345678]]</p>",en:"<p>Opening paragraph with enough visible words to validate article output.</p><h2 class=\"air-part-title\">English section</h2><p>[[NOTE:note_12345678]]</p>"},
 explanatoryNotes:{fr:[{id:"note_12345678",body:"A French explanatory note with enough visible words."}],en:[{id:"note_12345678",body:"An English explanatory note with enough visible words."}]},
 inlineMedia:[{id:"media_123456",type:"image",url:"https://media.patrickroziel.com/inline.jpg"}],
 bookCoverUrl:"https://media.patrickroziel.com/cover.jpg",coverSource:"cloudflare",
} as unknown as SocialPost;
const bodyId=articleBodyId("air",id);
const html=`<article class="air-article"><img src="cover.jpg"><h1>English title</h1><div id="${bodyId}"><p>Opening paragraph with enough visible words to validate article output.</p><h2>English section</h2><img src="inline.jpg"><p>1.</p></div></article><section class="explanatory-notes"><li><p>An English explanatory note with enough visible words.</p></li></section>`;

test("render validation requires the full article structure, media and notes",()=>{
 const result=checkRenderedArticle(html,post,"en");
 assert.deepEqual(result,{title:true,body:true,headings:true,images:true,notes:true,verified:true});
});

test("render validation rejects a page that has a title and version but no article body",()=>{
 const result=checkRenderedArticle('<article class="air-article"><img src="cover.jpg"><h1>English title</h1><div id="'+bodyId+'"></div></article>',post,"en");
 assert.equal(result.title,true);
 assert.equal(result.body,false);
 assert.equal(result.images,false);
 assert.equal(result.notes,false);
 assert.equal(result.verified,false);
});
