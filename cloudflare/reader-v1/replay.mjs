// Feed the live Scandal post back through the candidate adapter.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root = pathToFileURL(process.argv[2]+'/');
const {original}=await import(new URL('continuity/original-reader.mjs',root));
const {renderRich}=await import(new URL('owner/rich.mjs',root));
const {project,sections}=await import('./model.mjs');
assert.equal(sections(sections('<h2>X</h2>')),sections('<h2>X</h2>'));
assert.equal(project({section:'lights'},'<h2>'),'<h2>');
assert.throws(()=>project({section:'notes'},'[[NOTE:unresolved]]'));
const media={id:'example01',type:'text',title:'Test',format:'rich',body:'<p>A</p>'};
const v=renderRich({lang:'fr',edition:{description:'<h2 onclick="x()">A</h2>[[MEDIA:example01]][[NOTE:example02]]',explanatoryNotes:[{id:'example02',body:'B'}]},meta:{inlineMedia:[media]}}).readerFields();
assert.equal(v.readerMedia[0].format,'rich');
assert.equal(v.readerMedia[0].title,'Test');
assert.equal(v.readerNotes.length,1);
assert.ok(v.readerBody.startsWith('<h2 class="air-part-title">A</h2>'));
for(const file of [fs.readFileSync('urls','utf8').split('\n')[1].split('/').pop(),'lang1','lang2','lang3']){
 const html=fs.readFileSync(file,'utf8');
 const start=html.indexOf('<script nonce=',html.indexOf('</main>'));
 assert.ok(start>0);
 const script=html.slice(start,html.indexOf('</script>',start));
 const stream=JSON.parse(script.slice(script.indexOf('"7:X'),script.lastIndexOf(',[]')));
 const post=JSON.parse(stream.split('\n').find(l=>l.startsWith('b:')).slice(2))[3].children[3].initialPost;
 const alternates=Object.fromEntries([...html.matchAll(/hreflang="(..)" href="https:\/\/patrickroziel.com([^"]+)"/g)].map(m=>[m[1],m[2]]));
 const lang=['fr','en','pl','es'][file.startsWith('lang')?Number(file.at(-1)):0];
 const row={...post,lang,section:'scope',path:alternates[lang],alternates,title:post.title.fr,subtitle:post.subtitle.fr,readerBody:post.description.fr,cover:new URL(post.bookCoverUrl).pathname,publishedAt:post.date,card:html.match(/property="og:image" content="https:\/\/patrickroziel.com([^"]+)/)?.[1]};
 assert.equal(Object.keys(alternates).length,4);
 assert.ok(row.card);
 const out=original(row,'',script.split('"')[1]);
 fs.writeFileSync(file+'.after',html.slice(0,start)+out+html.slice(html.indexOf('</body>',start)));
 console.log(lang,row.title);
}
const sample=renderRich({lang:'fr',edition:{description:'<blockquote class="rich-link-card unknown" onclick="bad()"><a href="https://patrickroziel.com/fr/notes/example"><span class="rich-link-card-title">Test</span></a></blockquote>'}});
const card=sample.readerFields().readerBody;
assert.ok(card.includes('class="rich-link-card"')&&card.includes('class="rich-link-card-title"'));
assert.ok(!/onclick|unknown/.test(card));
assert.ok(!sample.readerFields(false).readerBody.includes('rich-link-card'));
