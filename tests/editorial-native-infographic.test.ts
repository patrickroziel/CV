import assert from "node:assert/strict";
import test from "node:test";
import {nativeInfographicData} from "../src/components/medias/NativeInfographic";
import type {InlinePostMedia} from "../src/lib/types";
const card=(id:string,lines:string[]):InlinePostMedia=>({id,type:"text",title:"Test",format:"rich",body:lines.map(l=>"<p>"+l+"</p>").join("")});
test("generic numeric charts validate and preserve labels",()=>{const d=nativeInfographicData(card("viz-bars-salt-fr",["Ocean|3.5|3,5 %|≋","Lake|34|34 %|◇","Note"]));assert.equal(d?.kind,"bars");if(d?.kind==="bars")assert.equal(d.rows[1].value,34);assert.equal(nativeInfographicData(card("viz-bars-salt-fr",["Ocean|-3|3","Note"])),null);});
test("ordinary legacy cards remain untouched",()=>{assert.equal(nativeInfographicData(card("servant-native-04-fr-1",["A","B"])),null);assert.equal(nativeInfographicData(card("sel-cristal-fr",["Incomplete"])),null);});
test("salt chart preserves all four values",()=>{const d=nativeInfographicData(card("sel-salinite-fr",["Serum : 0.9","▏","Ocean : 3.5","██","Mediterranean : 3.8","██","Dead Sea : 30–34","████","Note"]));assert.equal(d?.kind,"bars");if(d?.kind==="bars")assert.deepEqual(d.rows.map(r=>r.value),[0.9,3.5,3.8,34]);});
test("generic cards and triangle use translated copy",()=>{for(const lang of ["fr","en","pl","es"]){assert.equal(nativeInfographicData(card("viz-triangle-alchemy-"+lang,["A|B|sulfur","C|D|mercury","E|F|salt","Note"]))?.kind,"triangle");}});
