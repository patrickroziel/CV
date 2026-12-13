import assert from "node:assert/strict";
import test from "node:test";
import { aliceInfographicData, aliceInfographicImageIds, isAliceInfographic, episode10InfographicData, episode9InfographicData, episode8InfographicData, episode67InfographicData, episode35InfographicData, episode12InfographicData } from "../src/components/medias/AliceInfographic";
import { discourseInfographicData } from "../src/components/medias/AliceInfographic";
import type { InlinePostMedia } from "../src/lib/types";

const copy = [
  ["<p><strong>Avant :</strong> joie.</p><p><strong>Après :</strong> fatigue.</p><p>Souffrance → Isolement → Écoute → Espoir.</p><p>Schéma interprétatif.</p>", 4],
  ["<p>Asch, 1955.</p><p><strong>36,8 %</strong> — conformité.</p><p><strong>÷ 4</strong> — présence d’un allié.</p><p>Majorité : 100 — ████████████</p><p>Allié : 25 — ███</p><p>Indice relatif.</p>", 6],
  ["<p>Chapelier — SUBIR : attente.</p><p>Alice — COMPRENDRE : enquêter.</p><p>Reine — CONTRÔLER : réécrire.</p><p>Temps — LIMITES : apprendre.</p>", 4],
  ["<p>💬 Vouloir agir : pression possible.</p><p>♡ Chercher à comprendre : écouter.</p>", 2],
  ["<p>◷ 60 minutes brèves.</p><p>◷ 60 minutes longues.</p><p>16 études · 433 patients · 485 témoins.</p><p>Écoulement subjectif plus lent.</p>", 4],
] as const;

test("the five bilingual Alice cards render every saved line as a responsive visual without prose edits", () => {
  for (const locale of ["fr", "en"] as const) for (let index = 0; index < copy.length; index++) {
    const number = String(index + 1).padStart(2, "0");
    const id = `alice-${locale}-chart-${number}`;
    const item: InlinePostMedia = { id, type: "text", title: `Carte ${number}`, body: copy[index][0], format: "rich" };
    const imageIds = aliceInfographicImageIds(id);
    assert.equal(isAliceInfographic(item), true);
    const data = aliceInfographicData(item)!;
    assert.equal(data.locale, locale);
    assert.equal(data.number, String(index + 1));
    assert.equal(data.lines.length, copy[index][1]);
    assert.deepEqual(data.imageIds, imageIds);
    if (index === 0) for (const word of ["joie", "fatigue", "Isolement", "interprétatif"]) assert.ok(data.lines.join(" ").includes(word));
    if (index === 1) for (const word of ["36,8", "100", "25", "Indice relatif"]) assert.ok(data.lines.join(" ").includes(word));
    if (index === 4) for (const word of ["433", "485", "subjectif"]) assert.ok(data.lines.join(" ").includes(word));
  }
});

test("unrecognized or incomplete cards keep the ordinary text renderer and cannot consume images", () => {
  const bad: InlinePostMedia = { id: "alice-fr-chart-05", type: "text", title: "Incomplete", body: "<p>one line</p>", format: "rich" };
  assert.equal(isAliceInfographic(bad), false);
  assert.deepEqual(aliceInfographicImageIds("unrelated-chart-05"), []);
  assert.equal(aliceInfographicData(bad), null);
});


test("episode 10 selects all four rich visual layouts in French and English without touching Alice or ordinary cards", () => {
  const cases = { timelines: 3, housing: 8, "one-life": 5, rebuild: 5 };
  for (const locale of ["fr", "en"] as const) for (const [kind, count] of Object.entries(cases)) {
    const lines = Array.from({ length: count }, (_, i) => `Line ${i + 1} — ${locale}`);
    const item: InlinePostMedia = { id: `ep10-${kind}-${locale}`, type: "text", title: kind, body: lines.map(line => `<p>${line}</p>`).join(""), format: "rich" };
    assert.deepEqual(episode10InfographicData(item), { kind, locale, lines });
    assert.equal(isAliceInfographic(item), false);
    assert.deepEqual(aliceInfographicImageIds(item.id), []);
    assert.equal(episode10InfographicData({ ...item, body: "<p>Incomplete</p>" }), null);
    assert.equal(episode10InfographicData({ ...item, id: "ordinary-text-card" }), null);
  }
});

test("episode 9 recognises all ten bilingual cards and preserves fallback and other episodes", () => {
  for (const locale of ["fr", "en"] as const) for (const [kind, count] of Object.entries({ need: 5, responsibility: 7, records: 12, comparison: 11, cycle: 6 })) {
    const lines = Array.from({ length: count }, (_, i) => `Line ${i+1} ${locale}`);
    const item: InlinePostMedia = { id: `ep09-${kind}-${locale}`, type: "text", format: "rich", title: kind, body: lines.map(line => `<p>${line}</p>`).join("") };
    assert.deepEqual(episode9InfographicData(item), { kind, locale, lines });
    assert.equal(isAliceInfographic(item), false);
    assert.equal(episode10InfographicData(item), null);
    assert.equal(episode9InfographicData({ ...item, body: "<p>Incomplete</p>" }), null);
    assert.equal(episode9InfographicData({ ...item, id: "ordinary-text-card" }), null);
  }
});


test("episode 8 recognises all twelve localized native cards and keeps fallback", () => {
  for (const locale of ["fr", "en"] as const) for (const [kind, count] of Object.entries({ prevention: 9, work: 15, legacy: 13, roles: 13, timeline: 15, repair: 10 })) {
    const lines = Array.from({ length: count }, (_, i) => `Line ${i+1} ${locale}`);
    const item: InlinePostMedia = { id: `ep08-${kind}-${locale}`, type: "text", format: "rich", title: kind, body: lines.map(line => `<p>${line}</p>`).join("") };
    assert.deepEqual(episode8InfographicData(item), { kind, locale, lines });
    assert.equal(isAliceInfographic(item), false);
    assert.equal(episode9InfographicData(item), null);
    assert.equal(episode10InfographicData(item), null);
    assert.equal(episode8InfographicData({ ...item, body: "<p>Incomplete</p>" }), null);
  }
});

test("episodes six and seven select all twenty bilingual graphic cards and keep fallback", () => {
 for(const locale of ["fr","en"] as const) for(const [kind,count] of Object.entries({"07-housing":11,"07-mobility":9,"07-dalo":10,"07-delay":9,"07-belongings":7,"06-employers":7,"06-pay":7,"06-workflow":11,"06-investment":9,"06-distinction":12})) {
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`ep${kind}-${locale}`,type:"text",title:kind,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(episode67InfographicData(item),{kind,locale,lines});
  assert.equal(episode67InfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(isAliceInfographic(item),false);
  assert.equal(episode8InfographicData(item),null);
  assert.equal(episode9InfographicData(item),null);
  assert.equal(episode10InfographicData(item),null);
 }
});

test("Scope episodes three to five recognise all thirty bilingual cards",()=>{
 for(const locale of ["fr","en"] as const)for(const [kind,count] of Object.entries({"05-cycle":6,"05-visible":9,"05-opportunity":7,"05-research":9,"05-burdens":11,"04-journey":15,"04-consumption":8,"04-risks":9,"04-duration":7,"04-responsibility":5,"03-versions":9,"03-proof":10,"03-recording":7,"03-statistics":15,"03-return":9})){
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`ep${kind}-${locale}`,type:"text",title:kind,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(episode35InfographicData(item),{kind,locale,lines});
  assert.equal(episode35InfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(episode67InfographicData(item),null);
  assert.equal(isAliceInfographic(item),false);
 }
});

test("Scope episodes one and two recognise all twenty bilingual native guides",()=>{
 for(const locale of ["fr","en"] as const)for(const [kind,count] of Object.entries({"01-budget":10,"01-contradiction":10,"01-dignity":12,"01-contract":8,"01-rebuild":18,"02-roles":10,"02-hours":9,"02-recognition":9,"02-pressure":11,"02-timeline":13})){
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`ep${kind}-${locale}`,type:"text",title:kind,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(episode12InfographicData(item),{kind,locale,lines});
  assert.equal(episode12InfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(episode35InfographicData(item),null);
  assert.equal(isAliceInfographic(item),false);
 }
});

test("discourse episode one selects all eight bilingual native graphics without matching ordinary text",()=>{
 for(const locale of ["fr","en"] as const)for(const [number,count] of Object.entries({"1":11,"2":11,"3":8,"4":10})){
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`discours-01-${locale}-chart-${number}`,type:"text",title:number,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(discourseInfographicData(item),{number,locale,lines});
  assert.equal(discourseInfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(discourseInfographicData({...item,id:"ordinary-text-card"}),null);
  assert.equal(episode12InfographicData(item),null);
 }
});

import { gaslightingInfographicData } from "../src/components/medias/AliceInfographic";
test("gaslighting recognises all twelve bilingual guides and rejects malformed or unrelated cards",()=>{
 for(const locale of ["fr","en"] as const)for(const [number,count] of Object.entries({"1":9,"2":11,"3":9,"4":11,"5":7,"6":10})){
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`discours-02-${locale}-chart-${number}`,type:"text",title:number,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(gaslightingInfographicData(item),{number,locale,lines});
  assert.equal(gaslightingInfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(gaslightingInfographicData({...item,id:"ordinary-text-card"}),null);
  assert.equal(episode12InfographicData(item),null);
 }
});

import { discourse34InfographicData } from "../src/components/medias/AliceInfographic";
test("discours episodes three and four recognise all 22 bilingual guides",()=>{
 for(const locale of ["fr","en"] as const)for(const [kind,count] of Object.entries({"03-1":4,"03-2":7,"03-3":9,"03-4":9,"03-5":9,"03-6":9,"04-1":6,"04-2":9,"04-3":9,"04-4":11,"04-5":5})){
  const [ep,num]=kind.split("-");
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`discours-${ep}-${locale}-chart-${num}`,type:"text",title:kind,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(discourse34InfographicData(item),{kind,locale,lines});
  assert.equal(discourse34InfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(discourse34InfographicData({...item,id:"ordinary-text-card"}),null);
 }
});

import { discourse56InfographicData } from "../src/components/medias/AliceInfographic";
test("discours episodes five and six recognise all twenty bilingual guides",()=>{
 for(const locale of ["fr","en"] as const)for(const [kind,count] of Object.entries({"05-1":10,"05-2":8,"05-3":7,"05-4":7,"05-5":11,"06-1":9,"06-2":11,"06-3":11,"06-4":6,"06-5":11})){
  const [ep,num]=kind.split("-");
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`discours-${ep}-${locale}-chart-${num}`,type:"text",title:kind,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.deepEqual(discourse56InfographicData(item),{kind,locale,lines});
  assert.equal(discourse56InfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(discourse56InfographicData({...item,id:"ordinary-text-card"}),null);
  assert.equal(discourse34InfographicData(item),null);
 }
});

import { servantInfographicData } from "../src/components/medias/AliceInfographic";
test("all 54 Servant visual IDs resolve in both languages and unrelated or incomplete media do not",()=>{
 for(const locale of ["fr","en"] as const)for(let ep=1;ep<=9;ep++)for(let n=1;n<=3;n++){
  const kind=String(ep).padStart(2,"0")+"-"+n;
  const four=["03-1","04-3","09-1"].includes(kind),three=kind==="02-1";
  const count=four?9:three?7:5;
  const lines=Array.from({length:count},(_,i)=>`Line ${i+1} ${locale}`);
  const item:InlinePostMedia={id:`servant-native-${String(ep).padStart(2,"0")}-${locale}-${n}`,type:"text",title:kind,body:lines.map(l=>`<p>${l}</p>`).join(""),format:"rich"};
  assert.equal(servantInfographicData(item)?.kind,kind);
  assert.equal(servantInfographicData({...item,body:"<p>Incomplete</p>"}),null);
  assert.equal(servantInfographicData({...item,id:"ordinary-text-card"}),null);
 }
});
