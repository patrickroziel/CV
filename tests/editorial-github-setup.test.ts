import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GitHubOwnerSetup} from '../src/lib/server/editorial/github-setup';
import {sha256} from '../src/lib/server/editorial/crypto';
import type {EditorialStore} from '../src/lib/server/editorial/service';
function fixture(ownerId=307225840,permissions={}){
 const values=new Map<string,{value:unknown;etag:string}>();let calls=0;
 const store:EditorialStore={read:async<T>(key:string)=>values.get(key) as {value:T;etag:string}??null,write:async(key,value,etag)=>{if((values.get(key)?.etag??null)!==etag)throw new Error('conflict');values.set(key,{value:structuredClone(value),etag:sha256(JSON.stringify(value))});}};
 const fetcher=(async()=>{calls++;return Response.json({id:12,slug:'editorial',owner:{id:ownerId},permissions,client_id:'id',client_secret:'secret',pem:'DISCARD_PRIVATE_KEY',webhook_secret:'DISCARD_WEBHOOK'});}) as typeof fetch;
 return {setup:new GitHubOwnerSetup(store,'https://patrickroziel.com',fetcher),values,calls:()=>calls};
}
test('GitHub manifest requests no repository permissions and fixes all callback origins',async()=>{const f=fixture();const {manifest}=await f.setup.start();assert.deepEqual(manifest.default_permissions,{});assert.equal(manifest.public,false);assert.equal(manifest.redirect_url,'https://patrickroziel.com/api/editorial/setup/github/callback');assert.deepEqual(manifest.callback_urls,['https://patrickroziel.com/api/backoffice/callback']);});
test('manifest callback rejects foreign browsers, expired state and replay',async()=>{const f=fixture();const {state}=await f.setup.start();await assert.rejects(f.setup.complete(state,'wrong','code'));assert.equal(f.calls(),0);await f.setup.complete(state,sha256(state),'code');await assert.rejects(f.setup.complete(state,sha256(state),'code'));assert.equal(f.calls(),1);const g=fixture();const pending=await g.setup.start();for(const row of g.values.values())(row.value as {expires:number}).expires=0;await assert.rejects(g.setup.complete(pending.state,sha256(pending.state),'code'));assert.equal(g.calls(),0);});
test('only fixed owner and permissionless apps can bootstrap owner authentication',async()=>{for(const f of [fixture(1),fixture(307225840,{contents:'write'})]){const {state}=await f.setup.start();await assert.rejects(f.setup.complete(state,sha256(state),'code'));assert.equal(await f.setup.credentials(),null);}});
test('setup retains OAuth identity credentials only and refuses overwriting existing configuration',async()=>{const f=fixture();const {state}=await f.setup.start();await f.setup.complete(state,sha256(state),'code');const raw=JSON.stringify([...f.values.values()]);assert.ok(!raw.includes('DISCARD'));assert.equal((await f.setup.credentials())?.ownerId,307225840);await assert.rejects(f.setup.start());});
