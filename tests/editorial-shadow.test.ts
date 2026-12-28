import test from "node:test";
import assert from "node:assert/strict";
import {publishShadow} from "../src/lib/server/shadow-publish";
import type {PortfolioData} from "../src/lib/types";
test("shadow regeneration, removal, write failure and stale revisions",async()=>{
  let current:Awaited<ReturnType<Parameters<typeof publishShadow>[0]["current"]>>=null;
  const store:Parameters<typeof publishShadow>[0]={
    current:async()=>current,
    create:async()=>{},
    activate:async(value,etag)=>{
      assert.equal(etag,current?.etag??null);
      current={value,etag:String(value.revision)};
    }
  };
  const make=(body:string)=>({projects:[],featureVideos:[],lightNotes:[],mainShowreel:null,
    socialPosts:body?[{universe:"notes",visible:true,id:"a",description:{fr:body,en:"hello"},title:{fr:"test"}}]:[]
  }) as unknown as PortfolioData;
  await publishShadow(store,make("bonjour"),1);
  assert.deepEqual(await publishShadow(store,make("salut"),2),["notes/a/fr"]);
  assert.deepEqual(await publishShadow(store,make("stale"),1),[]);
  await assert.rejects(publishShadow({...store,create:async()=>{throw Error("offline")}},make(""),3),/offline/);
  assert.equal((await store.current())?.value.revision,2);
  assert.ok((await publishShadow(store,make(""),3)).includes("notes/a/en"));
});