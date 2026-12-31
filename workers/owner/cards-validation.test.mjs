import {validateCard} from "./cards.mjs";
import {JPEGEncoder} from "./jpeg-fallback.mjs";
import assert from "node:assert/strict";
const jpg=new JPEGEncoder(86).encode({data:new Uint8Array(1200*630*4),width:1200,height:630});
const file=b=>new Blob([b],{type:"image/jpeg"});
const insert=bytes=>Buffer.concat([jpg.subarray(0,2),Buffer.from(bytes),jpg.subarray(2)]);
const valid=await validateCard(file(jpg));
for(const marker of [0xe1,0xe2,0xed,0xfe]){
 assert.deepEqual(await validateCard(file(insert([255,marker,0,6,65,66,67,68]))),valid);
}
assert.deepEqual(await validateCard(file(insert([255]))),valid);
for(const [b,reason] of [[insert([255,0xe0,0,1]),"segment_length"],[insert([255,0xc3,0,2]),"marker_ffc3"],[jpg.subarray(0,-2),"missing_eoi"],[Buffer.concat([jpg,jpg]),"trailing_data"]]){
 await assert.rejects(validateCard(file(b)),e=>e.code==="jpeg_"+reason);
}
const frame=Buffer.from(jpg).indexOf(Buffer.from([255,192]));
for(const [offset,reason] of [[4,"precision"],[5,"height"],[7,"width"]]){
 const bad=Buffer.from(jpg);bad[frame+offset]^=1;
 await assert.rejects(validateCard(file(bad)),e=>e.code==="jpeg_"+reason);
}
