import {semantic,sections,project} from './model.mjs';
import assert from 'node:assert/strict';
const html='<h2>A</h2><p>B</p><h3>C</h3>';
for(const input of [html,'## A\r\nB\r\n### C','## A\n\nB\n\n### C']){
 assert.equal(semantic(input),html);
 for(const section of ['notes','scope'])assert.equal(project({section},semantic(input)),sections(html));
}
assert.equal(semantic('Un\n\nDeux'),'<p>Un</p><p>Deux</p>');
assert.equal(semantic('<pre>## X</pre>'),'<pre>## X</pre>');
assert.equal(semantic('[[NOTE:abc]]'),'[[NOTE:abc]]');
