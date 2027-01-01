import test from "node:test";
import assert from "node:assert/strict";
import {restoreMediaUrls,restoreMediaResponse,MEDIA_ORIGIN} from "./media-hydration.mjs";
const id="50c982e7-f0ae-4324-aae1-cb1a44a4e639";
const old="/sandbox-media00000000000/api/editorial/assets/"+id+"/sample.png";
const canonical=MEDIA_ORIGIN+"/api/editorial/assets/"+id+"/sample.png";
test("HTML attributes and serialized React media use the same canonical protected asset",()=>{
 const html='<figure><img src="'+old+'"><figcaption>Légende</figcaption></figure><script>self.__next_f.push([1,'+JSON.stringify(JSON.stringify({inlineMedia:[{url:old}]}))+'])</script>';
 const normalized=restoreMediaUrls(html);
 assert.equal(normalized,html.replaceAll(old,canonical));
 assert.equal(restoreMediaUrls(normalized),normalized);
});
test("Do not rewrite unrelated URLs, private routes, malformed UUIDs, encoded references or existing absolute URLs",()=>{
 for(const url of ["https://example.org"+old,"//example.org"+old,"/api/private/assets/"+id+"/sample.png",old.replace(id,"not-an-id"),encodeURIComponent(old),canonical,old.replace("sample.png","sample.png/other")]){
  assert.equal(restoreMediaUrls(url),url,url);
 }
});
test("Preserve status and access restrictions; only normalize successful HTML",async()=>{
 const good=await restoreMediaResponse(new Response('<img src="'+old+'">',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex","etag":"old"}}));
 assert.equal(await good.text(),'<img src="'+canonical+'">');
 assert.equal(good.headers.get("cache-control"),"private, no-store");
 assert.equal(good.headers.get("x-robots-tag"),"noindex");
 assert.equal(good.headers.get("etag"),null);
 for(const [status,type] of [[404,"text/html"],[403,"text/html"],[200,"application/json"],[200,"image/png"]]){
  const original=new Response(old,{status,headers:{"content-type":type}});
  assert.equal(await restoreMediaResponse(original),original);
 }
});
