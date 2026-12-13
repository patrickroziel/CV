"use client";

import { parseDocument } from "htmlparser2";
import type { InlinePostMedia } from "@/lib/types";
import { getL } from "@/lib/i18n-content";

const ID = /^alice-(fr|en)-chart-0([1-5])$/;

function textOf(node: { type: string; data?: string; children?: unknown[] }): string {
  if (node.type === "text") return node.data ?? "";
  return (node.children ?? []).map(child => textOf(child as typeof node)).join("");
}

function paragraphs(body: string): string[] {
  return parseDocument(body).children
    .filter(node => node.type === "tag" && node.name === "p")
    .map(node => textOf(node).trim());
}

export function isAliceInfographic(item: InlinePostMedia): boolean {
  if (item.type !== "text" || item.format !== "rich") return false;
  const match = ID.exec(item.id);
  return Boolean(match && paragraphs(item.body).length === ({ "1": 4, "2": 6, "3": 4, "4": 2, "5": 4 }[match[2]] ?? 0));
}

export function aliceInfographicData(item: InlinePostMedia) {
  if (!isAliceInfographic(item) || item.type !== "text") return null;
  const match = ID.exec(item.id)!;
  return { locale: match[1] as "fr" | "en", number: match[2], lines: paragraphs(item.body), imageIds: aliceInfographicImageIds(item.id) };
}

function pair(text: string): [string, string] {
  const index = text.indexOf(":");
  return index < 0 ? [text, ""] : [text.slice(0, index).trim(), text.slice(index + 1).trim()];
}

/** Image IDs stay in the saved article and in its language-specific markers. */
export function aliceInfographicImageIds(id: string): string[] {
  const match = ID.exec(id);
  if (!match) return [];
  const [, locale, number] = match;
  if (number === "1") return [`alice-film-hatter-${locale}`];
  if (number === "3") return ["hatter", "alice", "queen", "time"].map(name => `alice-film-${name}-${locale}`);
  if (number === "4") return [`alice-film-hatter-${locale}`, `alice-film-alice-${locale}`];
  if (number === "5") return [`alice-generated-time-${locale}`];
  return [];
}

function photo(media: InlinePostMedia | undefined, className = "") {
  if (!media || media.type !== "image") return null;
  return <img className={className} src={media.url} alt={media.alt || ""} loading="lazy" decoding="async" />;
}

function photoCredit(media: InlinePostMedia | undefined, locale: "fr" | "en") {
  if (!media || media.type !== "image") return null;
  const credit = [getL(media.caption, locale), media.credit, media.license].filter(Boolean).join(" · ");
  return credit ? <p className="alice-infographic__photo-credit">{credit}</p> : null;
}

/** The original, validated bilingual copy remains in each rich-text card body. */
export function AliceInfographic({ item, media }: { item: Extract<InlinePostMedia, { type: "text" }>; media: InlinePostMedia[] }) {
  const data = aliceInfographicData(item);
  if (!data) return null;
  const { locale, number, lines } = data;
  const byId = (id: string) => media.find(value => value.id === id);
  const film = (name: string) => byId(`alice-film-${name}-${locale}`);
  const label = item.title;
  return <figure className={`alice-infographic alice-infographic--${number}`} aria-label={label}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale === "fr" ? "REPÈRE VISUEL" : "VISUAL GUIDE"}</span><strong>{label}</strong></figcaption>
    {number === "1" && <>
      <div className="alice-infographic__split">
        {photo(film("hatter"), "alice-infographic__portrait")}
        <div className="alice-infographic__states">{lines.slice(0, 2).map((line, i) => { const [head, copy] = pair(line); return <div key={i} className={`alice-infographic__state alice-infographic__state--${i}`}><span aria-hidden="true">{i ? "◐" : "✦"}</span><div><strong>{head}</strong><p>{copy}</p></div></div>; })}</div>
      </div>
      <ol className="alice-infographic__flow">{lines[2].split("→").map((part, i) => <li key={i}>{part.trim()}</li>)}</ol>
      {photoCredit(film("hatter"), locale)}
      <p className="alice-infographic__footnote">{lines[3]}</p>
    </>}
    {number === "2" && <>
      <p className="alice-infographic__intro">{lines[0]}</p>
      <div className="alice-infographic__metrics">{lines.slice(1, 3).map((line, i) => { const [value, copy] = line.split("—"); return <div key={i}><strong>{value.trim()}</strong><span>{copy?.trim()}</span></div>; })}</div>
      <div className="alice-infographic__bars">{lines.slice(3, 5).map((line, i) => <div key={i}><span>{line.replace(/\s*—\s*[█]+$/, "")}</span><div role="img" aria-label={line.replace(/\s*—\s*[█]+$/, "")} className="alice-infographic__track"><i style={{ width: i ? "25%" : "100%" }} /></div></div>)}</div>
      <p className="alice-infographic__footnote">{lines[5]}</p>
    </>}
    {number === "3" && <><div className="alice-infographic__profiles">{lines.map((line, i) => { const [head, copy] = pair(line); return <div key={i} className="alice-infographic__profile">{photo(film(["hatter", "alice", "queen", "time"][i]), "alice-infographic__avatar")}<div><strong>{head}</strong><p>{copy}</p></div></div>; })}</div>{photoCredit(film("alice"), locale)}</>}
    {number === "4" && <><div className="alice-infographic__comparison">{lines.map((line, i) => { const [head, copy] = pair(line); return <div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head">{photo(film(i ? "alice" : "hatter"), "alice-infographic__avatar")}<strong>{head}</strong></div><p>{copy}</p></div>; })}</div>{photoCredit(film("alice"), locale)}</>}
    {number === "5" && <>
      {photo(byId(`alice-generated-time-${locale}`), "alice-infographic__time-photo")}
      <div className="alice-infographic__comparison">{lines.slice(0, 2).map((line, i) => <p key={i} className="alice-infographic__clock"><span aria-hidden="true">◷</span>{line.replace(/^◷\s*/, "")}</p>)}</div>
      <p className="alice-infographic__stats">{lines[2]}</p>
      {photoCredit(byId(`alice-generated-time-${locale}`), locale)}
      <p className="alice-infographic__footnote">{lines[3]}</p>
    </>}
  </figure>;
}


/** Episode 10 uses the same responsive visual-guide design as Alice.
 * Saved copy remains the single source of truth; malformed cards use the text fallback. */
const EPISODE10_ID = /^ep10-(timelines|housing|one-life|rebuild)-(fr|en)$/;
const EPISODE10_COUNTS: Record<string, number> = { timelines: 3, housing: 8, "one-life": 5, rebuild: 5 };

export function episode10InfographicData(item: InlinePostMedia) {
  if (item.type !== "text" || item.format !== "rich") return null;
  const match = EPISODE10_ID.exec(item.id);
  if (!match) return null;
  const lines = paragraphs(item.body);
  if (lines.length !== EPISODE10_COUNTS[match[1]] || lines.some(line => !line)) return null;
  return { kind: match[1], locale: match[2] as "fr" | "en", lines };
}

function dashPair(line: string): [string, string] {
  const index = line.indexOf(" — ");
  return index < 0 ? [line, ""] : [line.slice(0, index), line.slice(index + 3)];
}

export function Episode10Infographic({ item }: { item: Extract<InlinePostMedia, { type: "text" }> }) {
  const data = episode10InfographicData(item);
  if (!data) return null;
  const { kind, locale, lines } = data;
  return <figure className={`alice-infographic scope-episode10-infographic scope-episode10-infographic--${kind}`} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale === "fr" ? "REPÈRE VISUEL" : "VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {kind === "timelines" && <>
      <div className="alice-infographic__comparison">{lines.slice(0, 2).map((line, i) => { const [head, copy] = pair(line); return <div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-episode10-icon" aria-hidden="true">{i ? "⌂" : "◷"}</span><strong>{head}</strong></div><p>{copy}</p></div>; })}</div>
      <p className="alice-infographic__footnote">{lines[2]}</p>
    </>}
    {kind === "housing" && <>
      <ol className="scope-episode10-steps">{lines.slice(0, 4).map((line, i) => { const [head, copy] = dashPair(line); return <li key={i}><span aria-hidden="true" className="scope-episode10-step-number">{String(i + 1).padStart(2, "0")}</span><div><strong>{head}</strong><p>{copy}</p></div></li>; })}</ol>
      <div className="alice-infographic__states"><div className="alice-infographic__state alice-infographic__state--1"><span aria-hidden="true">◷</span><div><strong>{lines[4]}</strong><p>{lines[5]}</p></div></div></div>
      <p className="alice-infographic__footnote"><a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F18005">{lines[6]}</a></p>
      <p className="alice-infographic__footnote">{lines[7]}</p>
    </>}
    {kind === "one-life" && <>
      <div className="alice-infographic__metrics scope-episode10-metrics">{lines.slice(0, 3).map((line, i) => { const match = /^(\d+)\s+(.*)$/.exec(line); return <div key={i}>{match ? <><strong>{match[1]}</strong><span>{match[2]}</span></> : <span>{line}</span>}</div>; })}</div>
      <p className="alice-infographic__footnote">{lines[3]}</p>
      <p className="alice-infographic__footnote">{lines[4]}</p>
    </>}
    {kind === "rebuild" && <>
      <ol className="scope-episode10-steps scope-episode10-timeline">{lines.slice(0, 4).map((line, i) => { const [head, copy] = dashPair(line); return <li key={i}><span aria-hidden="true" className="scope-episode10-step-number">●</span><div><strong>{head}</strong><p>{copy}</p></div></li>; })}</ol>
      <p className="alice-infographic__footnote">{lines[4]}</p>
    </>}
  </figure>;
}


const EPISODE9_ID = /^ep09-(need|responsibility|records|comparison|cycle)-(fr|en)$/;
const EPISODE9_COUNTS: Record<string, number> = { need: 5, responsibility: 7, records: 12, comparison: 11, cycle: 6 };

export function episode9InfographicData(item: InlinePostMedia) {
  if (item.type !== "text" || item.format !== "rich") return null;
  const match = EPISODE9_ID.exec(item.id);
  if (!match) return null;
  const lines = paragraphs(item.body);
  if (lines.length !== EPISODE9_COUNTS[match[1]] || lines.some(line => !line)) return null;
  return { kind: match[1], locale: match[2] as "fr" | "en", lines };
}

export function Episode9Infographic({ item }: { item: Extract<InlinePostMedia, { type: "text" }> }) {
  const data = episode9InfographicData(item);
  if (!data) return null;
  const { kind, locale, lines } = data;
  const fr = locale === "fr";
  const foot = (line: string) => <p className="alice-infographic__footnote">{line}</p>;
  return <figure className={`alice-infographic scope-episode9-infographic scope-episode9-infographic--${kind}`} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{fr ? "REPÈRE VISUEL" : "VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {kind === "need" && <>
      <div className="alice-infographic__comparison">{[0, 1].map(i => <div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{i ? "▤" : "♡"}</span><strong>{lines[i*2]}</strong></div><p>{lines[i*2+1]}</p></div>)}</div>
      {foot(lines[4])}
    </>}
    {kind === "responsibility" && <>
      <div className="scope-ep9-org">
        <div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">▥</span><strong>{lines[0]}</strong><p>{lines[1]}</p><p>{lines[2]}</p></div>
        <span className="scope-ep9-arrow" aria-hidden="true">↓</span>
        <div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">▦</span><strong>{lines[3]}</strong></div>
        <span className="scope-ep9-arrow" aria-hidden="true">↓</span>
        <div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">◎</span><strong>{lines[4]}</strong><p>{lines[5]}</p></div>
      </div>{foot(lines[6])}
    </>}
    {kind === "records" && <>
      <div className="alice-infographic__metrics scope-ep9-record-metric"><div><strong>{lines[0]}</strong><span>{lines[1]}</span><p>{lines[2]}</p></div></div>
      <ol className="scope-episode10-steps scope-episode10-timeline">{[0,1,2,3].map(i => <li key={i}><span className="scope-episode10-step-number" aria-hidden="true">●</span><div><strong>{lines[3+i*2]}</strong><p>{lines[4+i*2]}</p></div></li>)}</ol>{foot(lines[11])}
    </>}
    {kind === "comparison" && <>
      <div className="alice-infographic__comparison">{[0,1].map(i => <div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{i ? "♡" : "≋"}</span><div><strong>{lines[i*5]}</strong><p>{lines[i*5+1]}</p></div></div><ul className="scope-ep9-compare-list">{lines.slice(i*5+2,i*5+5).map((line,j)=><li key={j}>{line}</li>)}</ul></div>)}</div>
      {foot(lines[10])}
    </>}
    {kind === "cycle" && <>
      <div className="scope-ep9-cycle">
        <svg className="scope-ep9-cycle-arrows" viewBox="0 0 300 300" aria-hidden="true"><g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">{[0,1,2,3].map(i=><g key={i} transform={`rotate(${i*90} 150 150)`} stroke={["#f2c885","#aacbe9","#c5b4ed","#95d7c8"][i]}><path d="M198 32 Q258 47 268 93"/><path d="M258 85 L269 96 L274 81"/></g>)}</g></svg>
        <div className="scope-ep9-cycle-center">{lines[0]}</div>
        {lines.slice(1,5).map((line,i)=><div key={i} className={`scope-ep9-cycle-node scope-ep9-cycle-node--${i}`}>{line}</div>)}
      </div>{foot(lines[5])}
    </>}
  </figure>;
}


const EPISODE8_ID = /^ep08-(prevention|work|legacy|roles|timeline|repair)-(fr|en)$/;
const EPISODE8_COUNTS: Record<string, number> = { prevention: 9, work: 15, legacy: 13, roles: 13, timeline: 15, repair: 10 };
export function episode8InfographicData(item: InlinePostMedia) {
  if (item.type !== "text" || item.format !== "rich") return null;
  const match = EPISODE8_ID.exec(item.id);
  if (!match) return null;
  const lines = paragraphs(item.body);
  if (lines.length !== EPISODE8_COUNTS[match[1]] || lines.some(line => !line)) return null;
  return { kind: match[1], locale: match[2] as "fr" | "en", lines };
}
export function Episode8Infographic({ item }: { item: Extract<InlinePostMedia, { type: "text" }> }) {
  const data = episode8InfographicData(item);
  if (!data) return null;
  const { kind, locale, lines } = data;
  const fr = locale === "fr";
  const foot = (line: string) => <p className="alice-infographic__footnote">{line}</p>;
  const timeline = (start: number, count: number) => <ol className="scope-episode10-steps scope-episode10-timeline">{Array.from({length: count}, (_, i) => <li key={i}><span className="scope-episode10-step-number" aria-hidden="true">●</span><div><strong>{lines[start+i*2]}</strong><p>{lines[start+i*2+1]}</p></div></li>)}</ol>;
  const bars = (values: [string, string, number][]) => <div className="alice-infographic__bars">{values.map(([label, value, width], i) => <div key={i}><span>{label} — {value}</span><div className="alice-infographic__track" role="img" aria-label={label + ": " + value}><i style={{width: width+"%"}} /></div></div>)}</div>;
  const compare = (icons: string[]) => <div className="alice-infographic__comparison">{[0,1].map(i => <div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{icons[i]}</span><strong>{lines[i*4]}</strong></div><ul className="scope-ep9-compare-list">{lines.slice(i*4+1,i*4+4).map((line,j)=><li key={j}>{line}</li>)}</ul></div>)}</div>;
  return <figure className={`alice-infographic scope-episode8-infographic scope-episode8-infographic--${kind}`} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{fr ? "REPÈRE VISUEL" : "VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {kind === "prevention" && <>{compare(["✚","≋"])}{foot(lines[8])}</>}
    {kind === "work" && <>{timeline(0,5)}<p className="alice-infographic__intro"><strong>{lines[10]}</strong></p>{bars([[lines[11],"35 h",100],[lines[12],"21 h",60]])}<div className="alice-infographic__metrics scope-ep9-record-metric"><div><strong>{lines[13]}</strong></div></div>{foot(lines[14])}</>}
    {kind === "legacy" && <>
      <a href="https://commons.wikimedia.org/wiki/File:Nouvelle_piscine_de_Marville_Grand_bassin.jpg" target="_blank" rel="noopener noreferrer"><img className="alice-infographic__time-photo" src="https://upload.wikimedia.org/wikipedia/commons/a/a2/Nouvelle_piscine_de_Marville_Grand_bassin.jpg" alt={lines[0]} loading="lazy" decoding="async" /></a>
      <p className="alice-infographic__photo-credit">{lines[1]} · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0</a></p>
      <p className="alice-infographic__intro"><strong>{lines[2]}</strong></p>{bars([[lines[3],fr?"25 M€ HT":"€25m excl. VAT",25/33.3*100],[lines[4],fr?"33,3 M€ HT":"€33.3m excl. VAT",100]])}
      <div className="alice-infographic__metrics"><div><strong>+33 %</strong><span>{lines[5]}</span></div><div><strong>{fr?"40,2 M€":"€40.2m"}</strong><span>{lines[6]}</span></div></div>
      <p className="alice-infographic__intro"><strong>{lines[7]}</strong></p>{bars([[lines[8],fr?"60 000":"60,000",20],[lines[9],fr?"300 000":"300,000",100]])}
      {foot(lines[10])}<p className="alice-infographic__footnote"><a href="https://www.ccomptes.fr/sites/default/files/2025-11/IDR2025-49.pdf" target="_blank" rel="noopener noreferrer">{lines[11]}</a></p><p className="alice-infographic__footnote"><a href="https://www.lagazettefrance.fr/article/les-nouvelles-piscines-de-seine-saint-denis-un-heritage-olympique-a-faire-fructifier" target="_blank" rel="noopener noreferrer">{lines[12]}</a></p>
    </>}
    {kind === "roles" && <><div className="scope-ep9-org">
      <div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">▥</span><strong>{lines[0]}</strong><p>{lines[1]}</p></div><span className="scope-ep9-arrow" aria-hidden="true">↓</span><p>{lines[2]}</p>
      <div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">▦</span><strong>{lines[3]}</strong><p>{lines[4]}</p></div><span className="scope-ep9-arrow" aria-hidden="true">↓</span>
      <div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">≋</span><strong>{lines[5]}</strong><p>{lines[6]}</p></div>
      </div><div className="alice-infographic__comparison">{[0,1].map(i => <div key={i} className="alice-infographic__compare"><span className="scope-ep9-icon" aria-hidden="true">{i?"✚":"⚖"}</span><strong>{lines[7+i*2]}</strong><p>{lines[8+i*2]}</p></div>)}</div>{foot(lines[11])}{foot(lines[12])}</>}
    {kind === "timeline" && <>{timeline(0,7)}{foot(lines[14])}</>}
    {kind === "repair" && <>{compare(["⚒","◎"])}<div className="alice-infographic__states"><div className="alice-infographic__state alice-infographic__state--1"><div><strong>{lines[8]}</strong><p>{lines[9]}</p></div></div></div></>}
  </figure>;
}


const EP67_COUNTS: Record<string, number> = {"07-housing":11,"07-mobility":9,"07-dalo":10,"07-delay":9,"07-belongings":7,"06-employers":7,"06-pay":7,"06-workflow":11,"06-investment":9,"06-distinction":12};
export function episode67InfographicData(item: InlinePostMedia) {
  if(item.type !== "text" || item.format !== "rich") return null;
  const m = /^ep(0[67]-[a-z]+)-(fr|en)$/.exec(item.id);
  if(!m) return null;
  const lines = paragraphs(item.body);
  if(lines.length !== EP67_COUNTS[m[1]] || lines.some(l=>!l)) return null;
  return {kind:m[1],locale:m[2] as "fr"|"en",lines};
}
export function Episode67Infographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}) {
  const d=episode67InfographicData(item); if(!d)return null;
  const {kind,locale,lines:l}=d;
  const foot=(s:string)=><p className="alice-infographic__footnote">{s}</p>;
  const metric=(i:number,j:number)=><div><strong>{l[i]}</strong><span>{l[j]}</span></div>;
  const node=(i:number,j?:number,icon?:string)=><div className="scope-ep9-node">{icon&&<span className="scope-ep9-icon" aria-hidden="true">{icon}</span>}<strong>{l[i]}</strong>{j!==undefined&&<p>{l[j]}</p>}</div>;
  const arrow=<span className="scope-ep9-arrow" aria-hidden="true">↓</span>;
  const compare=(size:number,icons:string[])=><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{icons[i]}</span><strong>{l[i*size]}</strong></div><ul className="scope-ep9-compare-list">{l.slice(i*size+1,(i+1)*size).map((s,j)=><li key={j}>{s}</li>)}</ul></div>)}</div>;
  return <figure className={`alice-infographic scope-ep67-infographic scope-ep67-infographic--${kind}`} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {kind==="07-housing"&&<><ol className="scope-episode10-steps scope-episode10-timeline">{[0,1,2,3,4].map(i=><li key={i}><span className="scope-episode10-step-number" aria-hidden="true">{["⌂","✉","↗","▣","⚿"][i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></li>)}</ol>{foot(l[10])}</>}
    {kind==="07-mobility"&&<>{compare(4,["✧","▣"])}{foot(l[8])}</>}
    {kind==="07-dalo"&&<>
      <div className="alice-infographic__metrics scope-ep9-record-metric">{metric(0,1)}</div>
      <div className="scope-ep67-donut"><svg viewBox="0 0 124 124" role="img" aria-label={l[2]+" — "+l[3]}><circle cx="62" cy="62" r="48" stroke="#81abd0" strokeOpacity=".35" strokeWidth="15" fill="none"/><circle cx="62" cy="62" r="48" stroke="#f7ce8a" strokeWidth="15" fill="none" pathLength="100" strokeDasharray="23.4 100" transform="rotate(-90 62 62)"/><text x="62" y="67" textAnchor="middle" fill="currentColor" fontSize="18" fontWeight="bold">{l[2]}</text></svg><div><p>{l[3]}</p><p>{l[4]}</p></div></div>
      <div className="scope-ep9-org"><strong>{l[5]}</strong>{node(6)}{arrow}{node(7)}{arrow}{node(8)}</div>
      <p className="alice-infographic__footnote"><a href="https://www.ccomptes.fr/fr/publications/le-droit-au-logement-opposable-dalo" target="_blank" rel="noopener noreferrer">{l[9]}</a></p>
    </>}
    {kind==="07-delay"&&<><div className="scope-ep67-clock"><svg viewBox="0 0 320 112" role="img" aria-label={l.slice(0,4).join(" — ")}><path d="M22 49 H298" stroke="#81abd0" strokeOpacity=".5" strokeWidth="4"/><path d="M32.3 49 H298" stroke="#f7ce8a" strokeWidth="4"/><circle cx="22" cy="49" r="4" fill="#aacbe9"/><circle cx="32.3" cy="49" r="4" fill="#aacbe9"/><circle cx="298" cy="49" r="5" fill="#f7ce8a"/><g fill="currentColor" fontSize="12"><text x="22" y="25">{l[0]}</text><text x="32" y="73">{l[1]}</text><text x="298" y="25" textAnchor="end">{l[2]}</text><text x="165" y="97" textAnchor="middle" fontWeight="bold">{l[3]}</text></g></svg></div><div className="alice-infographic__metrics">{metric(4,5)}{metric(6,7)}</div>{foot(l[8])}</>}
    {kind==="07-belongings"&&<><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className="alice-infographic__compare"><svg viewBox="0 0 144 80" aria-hidden="true">{[0,1,2,3].map(n=>i===0?<g key={n} transform={`translate(${8+n*33} ${n%2*6})`} stroke="#aacbe9" fill="#aacbe9" fillOpacity=".15"><rect x="0" y="23" width="26" height="46" rx="4"/><rect x="7" y="16" width="12" height="7" rx="2"/><path d="M8 32v28 M18 32v28"/></g>:<g key={n} transform={`translate(${14+n%2*58} ${8+Math.floor(n/2)*35})`} stroke="#f7ce8a" fill="#f7ce8a" fillOpacity=".25"><rect width="52" height="28" rx="2"/>{[3,15,27,39].map(x=><rect key={x} x={x} y="2" width="9" height="24" rx="1"/>)}</g>)}</svg><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div>)}</div><div className="scope-ep9-org">{node(4,5,"♨")}</div>{foot(l[6])}</>}
    {kind==="06-employers"&&<><div className="alice-infographic__states">{[0,1,2].map(i=><div key={i} className={`alice-infographic__state alice-infographic__state--${i%2}`}><span aria-hidden="true">{["🇧🇪","🇷🇺","🇦🇷"][i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></div>)}</div>{foot(l[6])}</>}
    {kind==="06-pay"&&<><div className="alice-infographic__states">{[0,1].map(i=><div key={i} className={`alice-infographic__state alice-infographic__state--${i}`}><div style={{width:"100%"}}><strong>{l[i*3]}</strong><div className="scope-ep67-inline-flow"><span>{l[i*3+1]}</span><b aria-hidden="true">→</b><span>{l[i*3+2]}</span></div></div></div>)}</div>{foot(l[6])}</>}
    {kind==="06-workflow"&&<><div className="alice-infographic__comparison">{node(0,1,"▣")}{node(2,3,"♪")}</div><div className="scope-ep9-org">{arrow}{node(4,5,"▤")}</div><div className="alice-infographic__comparison">{l.slice(6,10).map((s,i)=><div key={i} className="alice-infographic__compare"><strong>✓ {s}</strong></div>)}</div>{foot(l[10])}</>}
    {kind==="06-investment"&&<><div className="alice-infographic__metrics">{metric(0,1)}{metric(2,3)}</div><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(4,5)}</div><div className="scope-ep9-org">{arrow}</div><div className="alice-infographic__comparison">{node(6,undefined,"▣")}{node(7,undefined,"✧")}</div>{foot(l[8])}</>}
    {kind==="06-distinction"&&<>{compare(5,["♡","⚖"])}<div className="alice-infographic__states"><div className="alice-infographic__state alice-infographic__state--1"><div><strong>{l[10]}</strong><p>{l[11]}</p></div></div></div></>}
  </figure>;
}


const EP35_COUNTS: Record<string,number> = {"05-cycle":6,"05-visible":9,"05-opportunity":7,"05-research":9,"05-burdens":11,"04-journey":15,"04-consumption":8,"04-risks":9,"04-duration":7,"04-responsibility":5,"03-versions":9,"03-proof":10,"03-recording":7,"03-statistics":15,"03-return":9};
export function episode35InfographicData(item: InlinePostMedia) {
  if(item.type!=="text"||item.format!=="rich")return null;
  const m=/^ep(0[345]-[a-z]+)-(fr|en)$/.exec(item.id);if(!m)return null;
  const lines=paragraphs(item.body);if(lines.length!==EP35_COUNTS[m[1]]||lines.some(s=>!s))return null;
  return {kind:m[1],locale:m[2] as "fr"|"en",lines};
}
export function Episode35Infographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}) {
  const d=episode35InfographicData(item);if(!d)return null;
  const {kind,locale,lines:l}=d;
  const foot=(s:string,url?:string)=><p className="alice-infographic__footnote">{url?<a href={url} target="_blank" rel="noopener noreferrer">{s}</a>:s}</p>;
  const metric=(i:number,j:number)=><div><strong>{l[i]}</strong><span>{l[j]}</span></div>;
  const metrics=(pairs:number[][])=><div className="alice-infographic__metrics">{pairs.map(([i,j])=><div key={i}><strong>{l[i]}</strong><span>{l[j]}</span></div>)}</div>;
  const node=(i:number,j?:number,icon?:string)=><div className="scope-ep9-node">{icon&&<span className="scope-ep9-icon" aria-hidden="true">{icon}</span>}<strong>{l[i]}</strong>{j!==undefined&&<p>{l[j]}</p>}</div>;
  const arrow=<span className="scope-ep9-arrow" aria-hidden="true">↓</span>;
  const compare=(size:number,icons:string[])=><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{icons[i]}</span><strong>{l[i*size]}</strong></div><ul className="scope-ep9-compare-list">{l.slice(i*size+1,(i+1)*size).map((s,j)=><li key={j}>{s}</li>)}</ul></div>)}</div>;
  const timeline=(n:number,icons:string[])=><ol className="scope-episode10-steps scope-episode10-timeline">{Array.from({length:n},(_,i)=><li key={i}><span className="scope-episode10-step-number" aria-hidden="true">{icons[i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></li>)}</ol>;
  const panels=(n:number,icons:string[])=><div className="alice-infographic__states">{Array.from({length:n},(_,i)=><div key={i} className={`alice-infographic__state alice-infographic__state--${i%2}`}><span aria-hidden="true">{icons[i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></div>)}</div>;
  return <figure className={`alice-infographic scope-ep35-infographic scope-ep35-infographic--${kind}`} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {kind==="05-cycle"&&<><div className="scope-ep9-cycle"><svg className="scope-ep9-cycle-arrows" viewBox="0 0 300 300" aria-hidden="true"><g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">{[0,1,2,3].map(i=><g key={i} transform={`rotate(${i*90} 150 150)`} stroke={["#aacbe9","#f2c885","#c5b4ed","#95d7c8"][i]}><path d="M198 32 Q258 47 268 93"/><path d="M258 85 L269 96 L274 81"/></g>)}</g></svg><div className="scope-ep9-cycle-center">{l[0]}</div>{l.slice(1,5).map((s,i)=><div key={i} className={`scope-ep9-cycle-node scope-ep9-cycle-node--${i}`}>{s}</div>)}</div>{foot(l[5])}</>}
    {kind==="05-visible"&&<>{compare(4,["◎","▤"])}{foot(l[8])}</>}
    {kind==="05-opportunity"&&<>{metrics([[0,1],[2,3]])}<div className="scope-ep9-org">{arrow}{node(4,5,"▣")}</div>{foot(l[6])}</>}
    {kind==="05-research"&&<><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(0,1)}</div><div className="scope-ep35-effects"><svg viewBox="0 0 320 144" role="img" aria-label={l.slice(2,8).join(" — ")}><path d="M25 121H295 M160 22V121" stroke="currentColor" strokeOpacity=".45" strokeDasharray="3 3"/><g fill="currentColor" fontSize="11"><text x="10" y="13">{l[2]}</text><text x="310" y="13" textAnchor="end">{l[3]}</text><text x="160" y="138" textAnchor="middle">0</text></g><rect x="160" y="38" width="57" height="19" rx="3" fill="#f2c885"/><rect x="79" y="82" width="81" height="19" rx="3" fill="#95d7c8"/><g fill="currentColor" fontWeight="bold" fontSize="13"><text x="224" y="52">{l[4]}</text><text x="72" y="96" textAnchor="end">{l[6]}</text></g></svg><p><i style={{background:"#f2c885"}}/>{l[5]}</p><p><i style={{background:"#95d7c8"}}/>{l[7]}</p></div>{foot(l[8],"https://doi.org/10.1136/oemed-2025-110194")}</>}
    {kind==="05-burdens"&&<>{panels(5,["▣","€","♡","◐","◎"])}{foot(l[10])}</>}
    {kind==="04-journey"&&<>{timeline(5,["▣","◐","☾","♡","☀"])}{metrics([[10,11],[12,13]])}{foot(l[14])}</>}
    {kind==="04-consumption"&&<><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(0,1)}</div><div className="scope-ep35-people"><svg viewBox="0 0 300 48" aria-hidden="true">{Array.from({length:9},(_,i)=><g key={i} transform={`translate(${4+i*32} 2)`} fill="#f2c885"><circle cx="13" cy="7" r="5"/><rect x="7" y="15" width="12" height="20" rx="4"/><rect x="7" y="29" width="5" height="15" rx="2"/><rect x="14" y="29" width="5" height="15" rx="2"/><rect x="1" y="15" width="5" height="16" rx="2"/><rect x="20" y="15" width="5" height="16" rx="2"/></g>)}</svg>{foot(l[2])}</div><div className="alice-infographic__states">{[0,1].map(i=><div key={i} className="alice-infographic__state"><span aria-hidden="true">{i?"🇫🇷":"🇪🇸"}</span><div><strong>{l[3+i*2]}</strong><p>{l[4+i*2]}</p></div></div>)}</div>{foot(l[7],"https://www.ordre.pharmacien.fr/les-communications/focus-sur/les-actualites/bon-usage-des-benzodiazepines-campagne-de-sensibilisation-de-l-ansm")}</>}
    {kind==="04-risks"&&<><div className="alice-infographic__comparison">{[0,1,2,3].map(i=><div key={i} className="alice-infographic__compare"><span className="scope-ep9-icon" aria-hidden="true">{["☾","◎","↻","⚠"][i]}</span><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div>)}</div>{foot(l[8],"https://www.has-sante.fr/jcms/c_2863043/fr/quelle-place-pour-les-benzodiazepines-dans-l-anxiete")}</>}
    {kind==="04-duration"&&<><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(0,1)}</div><div className="scope-ep35-duration" role="img" aria-label={l[0]}>{Array.from({length:12},(_,i)=><span key={i} style={{background:i<8?"#81abd0":"#f2c885"}}/>)}</div><div className="scope-ep9-org">{node(2,undefined,"▤")}{arrow}{node(3,undefined,"↻")}{arrow}{node(4,undefined,"♡")}</div>{foot(l[5])}{foot(l[6],"https://www.has-sante.fr/jcms/c_2863043/fr/quelle-place-pour-les-benzodiazepines-dans-l-anxiete")}</>}
    {kind==="04-responsibility"&&<><div className="scope-ep35-scale"><svg viewBox="0 0 300 115" aria-hidden="true"><g fill="none" stroke="#f2c885" strokeWidth="4" strokeLinecap="round"><path d="M150 14V92 M112 98H188 M54 33H246"/></g><circle cx="150" cy="30" r="7" fill="#f2c885"/><g fill="#81abd0" fillOpacity=".25" stroke="#81abd0"><path d="M54 33L23 79H85Z M246 33L215 79H277Z"/><path d="M23 79Q54 106 85 79 M215 79Q246 106 277 79"/></g></svg></div><div className="alice-infographic__comparison">{node(0,1)}{node(2,3)}</div>{foot(l[4],"https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000025843565")}</>}
    {kind==="03-versions"&&<>{compare(4,["▤","◎"])}{foot(l[8])}</>}
    {kind==="03-proof"&&<><div className="scope-ep9-org">{node(0,1,"▤")}{arrow}{node(2,3,"▣")}{arrow}{node(4,5,"⚖")}</div>{foot(l[6],"https://www.service-public.gouv.fr/particuliers/vosdroits/F1137")}{foot(l[7],"https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000036762096")}{foot(l[8],"https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035643446")}{foot(l[9])}</>}
    {kind==="03-recording"&&<><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(0,1)}</div><div className="alice-infographic__comparison">{node(2,3,"✓")}{node(4,5,"⚖")}</div>{foot(l[6],"https://www.legifrance.gouv.fr/juri/id/JURITEXT000048769030")}</>}
    {kind==="03-statistics"&&<><p className="alice-infographic__intro">{l[0]}</p><div className="alice-infographic__bars">{[0,1,2,3,4].map(i=><div key={i}><span>{l[1+i*2]} — {l[2+i*2]}</span><div className="alice-infographic__track" role="img" aria-label={l[1+i*2]+": "+l[2+i*2]}><i style={{width:([66509,69461,75149,79887,81735][i]/81735*100)+"%",background:i===4?"#f2c885":"#81abd0"}}/></div></div>)}</div><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(11,12)}</div>{foot(l[13])}{foot(l[14],"https://www.justice.gouv.fr/sites/default/files/2026-06/RSJ2026%208_1.pdf")}</>}
    {kind==="03-return"&&<>{timeline(4,["↗","▤","✉","▣"])}{foot(l[8])}</>}
  </figure>;
}


const EP12_COUNTS: Record<string,number>={"01-budget":10,"01-contradiction":10,"01-dignity":12,"01-contract":8,"01-rebuild":18,"02-roles":10,"02-hours":9,"02-recognition":9,"02-pressure":11,"02-timeline":13};
export function episode12InfographicData(item: InlinePostMedia){
 if(item.type!=="text"||item.format!=="rich")return null;
 const m=/^ep(0[12]-[a-z]+)-(fr|en)$/.exec(item.id);if(!m)return null;
 const lines=paragraphs(item.body);if(lines.length!==EP12_COUNTS[m[1]]||lines.some(s=>!s))return null;
 return {kind:m[1],locale:m[2] as "fr"|"en",lines};
}
export function Episode12Infographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}){
 const d=episode12InfographicData(item);if(!d)return null;
 const {kind,locale,lines:l}=d;
 const foot=(s:string,url?:string)=><p className="alice-infographic__footnote">{url?<a href={url} target="_blank" rel="noopener noreferrer">{s}</a>:s}</p>;
 const metrics=(pairs:number[][])=><div className="alice-infographic__metrics">{pairs.map(([i,j])=><div key={i}><strong>{l[i]}</strong><span>{l[j]}</span></div>)}</div>;
 const node=(i:number,j?:number,icon?:string)=><div className="scope-ep9-node">{icon&&<span className="scope-ep9-icon" aria-hidden="true">{icon}</span>}<strong>{l[i]}</strong>{j!==undefined&&<p>{l[j]}</p>}</div>;
 const compare=(start:number,size:number,icons:string[])=><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className={`alice-infographic__compare alice-infographic__compare--${i}`}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{icons[i]}</span><strong>{l[start+i*size]}</strong></div><ul className="scope-ep9-compare-list">{l.slice(start+i*size+1,start+(i+1)*size).map((s,j)=><li key={j}>{s}</li>)}</ul></div>)}</div>;
 const bars=(pairs:number[][],widths:number[])=><div className="alice-infographic__bars">{pairs.map(([i,j],k)=><div key={i}><span>{l[i]} — {l[j]}</span><div className="alice-infographic__track" role="img" aria-label={l[i]+": "+l[j]}><i style={{width:widths[k]+"%",background:k===1?"#f2c885":"#81abd0"}}/></div></div>)}</div>;
 const quote=(i:number,j:number)=><div className="alice-infographic__states"><div className="alice-infographic__state"><span aria-hidden="true">❝</span><div><strong>{l[i]}</strong><p>{l[j]}</p></div></div></div>;
 const donut=(segments:number[],label:string,legend:number[][])=><div className="scope-ep67-donut"><svg viewBox="0 0 124 124" role="img" aria-label={label+" — "+legend.map(([i,j])=>l[i]+" "+l[j]).join("; ")}><circle cx="62" cy="62" r="48" stroke="#81abd0" strokeOpacity=".25" strokeWidth="15" fill="none"/>{segments.map((s,i)=><circle key={i} cx="62" cy="62" r="48" stroke={i===0?"#81abd0":"#f2c885"} strokeWidth="15" fill="none" pathLength="100" strokeDasharray={s+" 100"} transform="rotate(-90 62 62)"/>)}<text x="62" y="68" textAnchor="middle" fill="currentColor" fontSize="20" fontWeight="bold">{label}</text></svg><div className="scope-ep12-legend">{legend.map(([i,j],k)=><div key={i}><i style={{background:["#f2c885","#81abd0","rgba(129,171,208,.25)"][k]}}/><div><strong>{l[i]}</strong><p>{l[j]}</p></div></div>)}</div></div>;
 return <figure className={`alice-infographic scope-ep12-infographic scope-ep12-infographic--${kind}`} aria-label={item.title}>
 <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
 {kind==="01-budget"&&<>{metrics([[0,1],[2,3]])}{donut([0,30], "30 %",[[4,5],[6,7]])}<div className="alice-infographic__metrics scope-ep9-record-metric"><div><strong>{l[8]}</strong></div></div>{foot(l[9])}</>}
 {kind==="01-contradiction"&&<>{compare(0,4,["▣","⌂"])}<div className="scope-ep9-org"><svg className="scope-ep12-branch" viewBox="0 0 320 96" aria-hidden="true"><path d="M75 5V20L137 43 M245 5V20L183 43 M127 42L137 43L132 34 M188 34L183 43L193 42" stroke="#aacbe9" fill="none" strokeWidth="2"/><circle cx="160" cy="53" r="13" stroke="#95d7c8" fill="#95d7c822"/><path d="M135 94Q135 70 160 70Q185 70 185 94Z" fill="#95d7c822" stroke="#95d7c8"/></svg><strong>{l[8]}</strong></div>{foot(l[9])}</>}
 {kind==="01-dignity"&&<>{quote(0,1)}<div className="alice-infographic__comparison">{node(2,3,"↗")}{node(4,5,"€")}</div><p className="alice-infographic__intro">{l[6]}</p>{bars([[7,8],[9,10]],[29,31])}<div className="alice-infographic__metrics scope-ep9-record-metric"><div><strong>{locale==="fr"?"+2 points":"+2 percentage points"}</strong></div></div>{foot(l[11],"https://dares.travail-emploi.gouv.fr/publication/quelles-evolutions-des-conditions-de-travail-et-des-risques-psychosociaux-depuis-2016")}</>}
 {kind==="01-contract"&&<><div className="scope-ep9-org">{node(0,undefined,"▤")}<svg className="scope-ep12-branch" viewBox="0 0 320 45" aria-hidden="true"><path d="M160 0V15H80V40 M160 15H240V40 M74 32L80 40L86 32 M234 32L240 40L246 32" stroke="#aacbe9" strokeWidth="2" fill="none"/></svg></div><div className="alice-infographic__metrics">{[0,1].map(i=><div key={i}><span>{l[1+3*i]}</span><strong>{l[2+3*i]}</strong><p>{l[3+3*i]}</p></div>)}</div>{foot(l[7],"https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006901285")}</>}
 {kind==="01-rebuild"&&<>{compare(0,4,["✈","⚿"])}<p className="alice-infographic__intro">{l[8]}</p>{bars([[9,10],[11,12]],[8/21*100,100])}{metrics([[13,14],[15,16]])}<div className="scope-ep9-org"><strong>{l[17]}</strong></div></>}
 {kind==="02-roles"&&<><div className="alice-infographic__states">{[0,1,2].map(i=><div key={i} className="alice-infographic__state"><span aria-hidden="true">{["◈","▣","◇"][i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></div>)}</div><div className="scope-ep9-org"><span className="scope-ep9-arrow" aria-hidden="true">↓</span></div>{metrics([[6,7]])}<div className="scope-ep9-org">{node(8,9,"▤")}</div></>}
 {kind==="02-hours"&&<><div className="scope-ep12-clock"><svg viewBox="0 0 320 200" role="img" aria-label={l[0]+" "+l[1]+"; "+l[2]+" — "+l[4]}><circle cx="160" cy="100" r="72" stroke="#81abd0" strokeOpacity=".25" strokeWidth="20" fill="none"/><circle cx="160" cy="100" r="72" stroke="#f2c885" strokeWidth="20" fill="none" pathLength="24" strokeDasharray="20 24" transform="rotate(15 160 100)"/>{[0,6,12,18].map(n=><text key={n} x={160+94*Math.sin(n/24*Math.PI*2)} y={104-88*Math.cos(n/24*Math.PI*2)} textAnchor="middle" fill="currentColor" fontSize="11">{locale==="fr"?n+" h":n+":00"}</text>)}<text x="160" y="97" fill="currentColor" textAnchor="middle" fontSize="28" fontWeight="bold">{l[0]}</text><text x="160" y="117" fill="currentColor" textAnchor="middle" fontSize="11">{l[1]}</text></svg></div>{metrics([[2,3],[4,5],[6,7]])}{foot(l[8],"https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033020428")}</>}
 {kind==="02-recognition"&&<>{compare(0,4,["✓","⚠"])}{foot(l[8])}</>}
 {kind==="02-pressure"&&<>{quote(0,1)}<p className="alice-infographic__intro">{l[2]}</p>{donut([78,29],"78 %",[[3,4],[5,6],[7,8]])}{foot(l[9],"https://www.helloworkplace.fr/sante-mentale-signaux-empreinte-humaine/")}{foot(l[10],"https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035640828")}</>}
 {kind==="02-timeline"&&<><ol className="scope-episode10-steps scope-episode10-timeline">{[0,1,2,3,4,5].map(i=><li key={i}><span className="scope-episode10-step-number" aria-hidden="true">{["▣","▤","↗","◷","✉","×"][i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></li>)}</ol>{foot(l[12])}</>}
 </figure>;
}

/** Bilingual native visual guides for Discours & influence. */
const DISCOURSE_COUNTS: Record<string,number> = { "1":11, "2":11, "3":8, "4":10 };
export function discourseInfographicData(item: InlinePostMedia) {
  if (item.type !== "text" || item.format !== "rich") return null;
  const match = /^discours-01-(fr|en)-chart-([1-4])$/.exec(item.id);
  if (!match) return null;
  const lines = paragraphs(item.body);
  if (lines.length !== DISCOURSE_COUNTS[match[2]] || lines.some(line => !line)) return null;
  return { locale: match[1] as "fr" | "en", number: match[2], lines };
}
export function DiscourseInfographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}) {
  const d=discourseInfographicData(item); if(!d)return null;
  const {locale,number,lines:l}=d;
  const colors=["#8e9de2","#75bfae","#d6aa66","#b69ada"];
  const foot=(s:string)=><p className="alice-infographic__footnote">{s}</p>;
  const gridStyle={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 190px),1fr))",gap:"12px"};
  const panel=(i:number,head:string,copy:string,icon:string)=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i],minWidth:0}}><span aria-hidden="true" className="scope-ep9-icon" style={{color:colors[i]}}>{icon}</span><strong>{head}</strong><p>{copy}</p></div>;
  return <figure className={"alice-infographic scope-discourse-infographic scope-discourse-infographic--"+number} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {number==="1"&&<><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className={"alice-infographic__compare alice-infographic__compare--"+i} style={{borderColor:i?"#c97878":"#75bfae"}}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" style={{color:i?"#c97878":"#75bfae"}} aria-hidden="true">{i?"×":"✓"}</span><strong>{l[i*5]}</strong></div><ul className="scope-ep9-compare-list">{l.slice(i*5+1,i*5+5).map((s,j)=><li key={j}>{s}</li>)}</ul></div>)}</div>{foot(l[10])}</>}
    {number==="2"&&<><ol className="scope-episode10-steps scope-episode10-timeline">{[0,1,2,3,4].map(i=><li key={i}><span className="scope-episode10-step-number" style={{color:i===4?"#c97878":undefined}} aria-hidden="true">{["◎","⚠","↗","♧","×"][i]}</span><div><strong>{l[2*i]}</strong><p>{l[2*i+1]}</p></div></li>)}</ol>{foot(l[10])}</>}
    {number==="3"&&<div style={gridStyle}>{[0,1,2,3].map(i=>panel(i,l[i*2],l[i*2+1],["▥","▣","◉","♧"][i]))}</div>}
    {number==="4"&&<><div className="scope-ep9-org"><div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">◎</span><strong>{l[0]}</strong></div><svg viewBox="0 0 320 60" width="100%" aria-hidden="true" style={{maxHeight:60}}><g fill="none" strokeWidth="2" strokeLinecap="round">{colors.map((color,i)=><path key={i} d={`M160 2 V15 H${40+80*i} V56`} stroke={color}/>)}</g></svg></div><div style={gridStyle}>{[0,1,2,3].map(i=>panel(i,l[1+i*2],l[2+i*2],["♡","▣","♧","€"][i]))}</div>{foot(l[9])}</>}
  </figure>;
}

/** Native visual guides for Scope's gaslighting article; all displayed copy comes from the saved locale. */
const GASLIGHT_COUNTS: Record<string,number> = {"1":9,"2":11,"3":9,"4":11,"5":7,"6":10};
export function gaslightingInfographicData(item: InlinePostMedia) {
  if(item.type!=="text"||item.format!=="rich")return null;
  const m=/^discours-02-(fr|en)-chart-([1-6])$/.exec(item.id);if(!m)return null;
  const lines=paragraphs(item.body);
  if(lines.length!==GASLIGHT_COUNTS[m[2]]||lines.some(s=>!s))return null;
  return {locale:m[1] as "fr"|"en",number:m[2],lines};
}
export function GaslightingInfographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}) {
  const d=gaslightingInfographicData(item);if(!d)return null;
  const {locale,number,lines:l}=d;
  const colors=["#75bfae","#81abd0","#d6aa66","#b69ada","#c97878"];
  const foot=(s:string)=><p className="alice-infographic__footnote">{s}</p>;
  const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 190px),1fr))",gap:"12px"};
  const panel=(i:number,head:string,copy:string,icon:string)=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i],minWidth:0}}><span className="scope-ep9-icon" style={{color:colors[i]}} aria-hidden="true">{icon}</span><strong>{head}</strong><p>{copy}</p></div>;
  const metric=(i:number,j:number)=><div key={i}><strong>{l[i]}</strong><span>{l[j]}</span></div>;
  return <figure className={"alice-infographic scope-gaslighting-infographic scope-gaslighting-infographic--"+number} aria-label={item.title}>
    <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
    {number==="1"&&<div className="alice-infographic__states">{[0,1,2].map(i=><div key={i} className="alice-infographic__state" style={{borderColor:colors[i+1]}}><span aria-hidden="true" style={{color:colors[i+1]}}>{["≋","♧","◎"][i]}</span><div><strong>{l[3*i]}</strong><p>{l[3*i+1]}</p><p className="alice-infographic__footnote">{l[3*i+2]}</p></div></div>)}</div>}
    {number==="2"&&<><ol className="scope-episode10-steps scope-episode10-timeline">{[0,1,2,3,4].map(i=><li key={i}><span className="scope-episode10-step-number" style={{color:colors[i]}} aria-hidden="true">{["◎","×","⚠","↻","?"][i]}</span><div><strong>{l[2*i]}</strong><p>{l[2*i+1]}</p></div></li>)}</ol>{foot(l[10])}</>}
    {number==="3"&&<><div className="alice-infographic__metrics">{metric(0,1)}{metric(2,3)}</div><div className="scope-ep9-org"><strong>{l[4]}</strong><svg viewBox="0 0 300 18" width="100%" aria-hidden="true"><path d="M5 9H290L281 2M290 9L281 16" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg></div><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(5,6)}</div><div className="alice-infographic__bars"><div><span>{l[7]}</span><div className="alice-infographic__track" role="img" aria-label={l[7]}><i style={{width:116/164*100+"%",background:colors[2]}}/></div></div></div>{foot(l[8])}</>}
    {number==="4"&&<><div style={grid}>{panel(1,l[0],l[1],"▣")}{panel(2,l[2],l[3],"♧")}</div><div className="scope-ep9-org"><span className="scope-ep9-arrow" aria-hidden="true">↓</span><div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">▤</span><strong>{l[4]}</strong><p>{l[5]}</p></div></div><div className="alice-infographic__metrics">{metric(6,7)}{metric(8,9)}</div>{foot(l[10])}</>}
    {number==="5"&&<><div className="alice-infographic__states">{[0,1,2].map(i=><div key={i} className="alice-infographic__state" style={{borderColor:colors[[0,1,4][i]]}}><span aria-hidden="true" style={{color:colors[[0,1,4][i]]}}>{["✓","≋","⚠"][i]}</span><div><strong>{l[2*i]}</strong><p>{l[2*i+1]}</p></div></div>)}</div>{foot(l[6])}</>}
    {number==="6"&&<><p className="alice-infographic__intro">{l[0]}</p><div className="alice-infographic__bars">{[0,1,2].map(i=><div key={i}><span>{l[1+i*2]} — {l[2+i*2]}</span><div className="alice-infographic__track" role="img" aria-label={l[1+i*2]+" "+l[2+i*2]}><i style={{width:[60,22,15][i]+"%",background:colors[i]}}/></div></div>)}</div>{foot(l[7])}{foot(l[8])}{foot(l[9])}</>}
  </figure>;
}

/** Native bilingual visual guides for Discours & influence episodes 3 and 4. */
const DISCOURSE34_COUNTS: Record<string,number>={"03-1":4,"03-2":7,"03-3":9,"03-4":9,"03-5":9,"03-6":9,"04-1":6,"04-2":9,"04-3":9,"04-4":11,"04-5":5};
export function discourse34InfographicData(item:InlinePostMedia){
 if(item.type!=="text"||item.format!=="rich")return null;
 const m=/^discours-(03|04)-(fr|en)-chart-([1-6])$/.exec(item.id);if(!m)return null;
 const kind=m[1]+"-"+m[3],lines=paragraphs(item.body);
 if(lines.length!==DISCOURSE34_COUNTS[kind]||lines.some(s=>!s))return null;
 return {kind,locale:m[2] as "fr"|"en",lines};
}
export function Discourse34Infographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}){
 const d=discourse34InfographicData(item);if(!d)return null;
 const {kind,locale,lines:l}=d;
 const colors=["#81abd0","#b69ada","#d6aa66","#75bfae","#c97878"];
 const foot=(s:string)=><p className="alice-infographic__footnote">{s}</p>;
 const node=(i:number,j?:number,icon?:string)=><div className="scope-ep9-node">{icon&&<span className="scope-ep9-icon" aria-hidden="true">{icon}</span>}<strong>{l[i]}</strong>{j!==undefined&&<p>{l[j]}</p>}</div>;
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 190px),1fr))",gap:"12px",padding:".8rem"};
 const panel=(i:number,j:number,icon:string,c:number)=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[c],minWidth:0}}><span className="scope-ep9-icon" style={{color:colors[c]}} aria-hidden="true">{icon}</span><strong>{l[i]}</strong><p>{l[j]}</p></div>;
 const states=(n:number,icons:string[],c:number[])=><div className="alice-infographic__states">{Array.from({length:n},(_,i)=><div key={i} className="alice-infographic__state" style={{borderColor:colors[c[i]]}}><span aria-hidden="true" style={{color:colors[c[i]]}}>{icons[i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></div>)}</div>;
 const timeline=(n:number,icons:string[])=><ol className="scope-episode10-steps scope-episode10-timeline">{Array.from({length:n},(_,i)=><li key={i}><span className="scope-episode10-step-number" style={{color:colors[i]}} aria-hidden="true">{icons[i]}</span><div><strong>{l[2*i]}</strong><p>{l[2*i+1]}</p></div></li>)}</ol>;
 const metric=(i:number,j:number)=><div key={i}><strong>{l[i]}</strong><span>{l[j]}</span></div>;
 const comparison=(start:number,size:number,icons:string[])=><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i?3:2]}}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" aria-hidden="true">{icons[i]}</span><strong>{l[start+i*size]}</strong></div><ul className="scope-ep9-compare-list">{l.slice(start+i*size+1,start+(i+1)*size).map((s,j)=><li key={j}>{s}</li>)}</ul></div>)}</div>;
 const arrow=<span className="scope-ep9-arrow" aria-hidden="true">↓</span>;
 return <figure className={"alice-infographic scope-discourse34-infographic scope-discourse34-infographic--"+kind} aria-label={item.title}>
 <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
 {kind==="03-1"&&<><div className="scope-ep9-org">{node(0,undefined,"◎")}<svg viewBox="0 0 320 60" width="100%" aria-hidden="true" style={{maxHeight:60}}><path d="M160 4L80 54M80 54L81 44M80 54L90 55" stroke={colors[1]} strokeWidth="2" fill="none"/></svg></div><div style={grid}>{[1,2].map((i)=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i===1?0:4]}}><span className="scope-ep9-icon" aria-hidden="true">{i===1?"◉":"♡"}</span><strong>{l[i]}</strong></div>)}</div>{foot(l[3])}</>}
 {kind==="03-2"&&<><p className="alice-infographic__intro">{l[0]}</p><div className="alice-infographic__metrics scope-ep9-record-metric"><div><strong>{l[1]}</strong></div></div><svg viewBox="0 0 320 128" width="100%" role="img" aria-label={l[2]+" "+l[3]+"; "+l[4]+" "+l[5]}>{Array.from({length:40},(_,i)=><g key={i} transform={`translate(${10+(i%10)*31},${4+Math.floor(i/10)*31})`} fill={i<26?colors[2]:colors[3]}><circle cx="10" cy="5" r="4"/><rect x="5" y="11" width="10" height="10" rx="3"/><rect x="5" y="19" width="4" height="9" rx="1.5"/><rect x="11" y="19" width="4" height="9" rx="1.5"/></g>)}</svg><div className="alice-infographic__metrics">{metric(2,3)}{metric(4,5)}</div>{foot(l[6])}</>}
 {kind==="03-3"&&<>{states(4,["⚑","⇄","↘","⚠"],[0,1,2,4])}{foot(l[8])}</>}
 {kind==="03-4"&&<>{timeline(3,["▣","◎","⚖"])}<div className="alice-infographic__metrics scope-ep9-record-metric">{metric(6,7)}</div>{foot(l[8])}</>}
 {kind==="03-5"&&<>{states(4,["≋","♧","♡","⚠"],[3,0,2,4])}{foot(l[8])}</>}
 {kind==="03-6"&&<>{comparison(0,4,["≋","♡"])}{foot(l[8])}</>}
 {kind==="04-1"&&<><p className="alice-infographic__intro">{l[0]}</p><div style={grid}>{panel(1,2,"◉",4)}{panel(3,4,"♧",3)}</div>{foot(l[5])}</>}
 {kind==="04-2"&&<>{timeline(4,["▥","◎","▤","▣"])}{foot(l[8])}</>}
 {kind==="04-3"&&<><div className="scope-ep9-org">{node(0,1,"▥")}</div><div className="alice-infographic__metrics scope-ep9-record-metric">{metric(2,3)}</div><div style={grid}>{panel(4,5,"◉",0)}{panel(6,7,"▣",1)}</div>{foot(l[8])}</>}
 {kind==="04-4"&&<>{comparison(0,5,["🇪🇺","🇫🇷"])}{foot(l[10])}</>}
 {kind==="04-5"&&<><svg viewBox="0 0 320 128" width="100%" aria-hidden="true"><g stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none"><path d="M160 14V112M113 116H207M48 33H272"/><circle cx="160" cy="32" r="6"/><path d="M48 34L14 86H82ZM272 34L238 86H306Z"/><path d="M14 86Q48 111 82 86M238 86Q272 111 306 86"/></g><path d="M14 86Q48 111 82 86Z" fill={colors[0]} fillOpacity=".45"/><path d="M238 86Q272 111 306 86Z" fill={colors[3]} fillOpacity=".45"/></svg><div style={grid}>{panel(0,1,"⚖",0)}{panel(2,3,"♡",3)}</div><div className="scope-ep9-org"><strong>{l[4]}</strong></div></>}
 </figure>;
}

/** Native bilingual visual guides for Discours & influence episodes 5 and 6. */
const DISCOURSE56_COUNTS:Record<string,number>={"05-1":10,"05-2":8,"05-3":7,"05-4":7,"05-5":11,"06-1":9,"06-2":11,"06-3":11,"06-4":6,"06-5":11};
export function discourse56InfographicData(item:InlinePostMedia){
 if(item.type!=="text"||item.format!=="rich")return null;
 const m=/^discours-(05|06)-(fr|en)-chart-([1-5])$/.exec(item.id);if(!m)return null;
 const kind=m[1]+"-"+m[3],lines=paragraphs(item.body);
 if(lines.length!==DISCOURSE56_COUNTS[kind]||lines.some(s=>!s))return null;
 return {kind,locale:m[2] as "fr"|"en",lines};
}
export function Discourse56Infographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}){
 const d=discourse56InfographicData(item);if(!d)return null;
 const {kind,locale,lines:l}=d;
 const colors=["#81abd0","#b69ada","#d6aa66","#75bfae","#c97878"];
 const foot=(s:string)=><p className="alice-infographic__footnote">{s}</p>;
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 150px),1fr))",gap:"12px",padding:".8rem"};
 const panel=(i:number,j:number,icon:string,c:number)=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[c],minWidth:0}}><span className="scope-ep9-icon" style={{color:colors[c]}} aria-hidden="true">{icon}</span><strong>{l[i]}</strong><p>{l[j]}</p></div>;
 const comparison=(size:number,icons:string[],cs:number[])=><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[cs[i]]}}><div className="alice-infographic__compare-head"><span className="scope-ep9-icon" style={{color:colors[cs[i]]}} aria-hidden="true">{icons[i]}</span><strong>{l[i*size]}</strong></div><ul className="scope-ep9-compare-list">{l.slice(i*size+1,(i+1)*size).map((s,j)=><li key={j}>{s}</li>)}</ul></div>)}</div>;
 const timeline=(n:number,icons:string[])=><ol className="scope-episode10-steps scope-episode10-timeline">{Array.from({length:n},(_,i)=><li key={i}><span className="scope-episode10-step-number" style={{color:colors[i]}} aria-hidden="true">{icons[i]}</span><div><strong>{l[i*2]}</strong><p>{l[i*2+1]}</p></div></li>)}</ol>;
 return <figure className={"alice-infographic scope-discourse56-infographic scope-discourse56-infographic--"+kind} aria-label={item.title}>
 <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
 {kind==="05-1"&&<>{comparison(4,["▥","◎"],[0,1])}{foot(l[8])}{foot(l[9])}</>}
 {kind==="05-2"&&<><div className="alice-infographic__comparison">{[0,1].map(i=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i?3:2],minWidth:0}}><strong>{l[i]}</strong><svg viewBox="0 0 160 154" width="100%" role="img" aria-label={l[i+2]}><g stroke={colors[i?3:2]} strokeWidth="1.5" opacity=".8">{[25,80,135].map(x=>i?<g key={x}>{[25,80,135].map(xx=><path key={xx} d={`M${x} 31L${xx} 124`}/>)}</g>:<g key={x}><path d={`M80 76L${x} 31M80 76L${x} 124`}/></g>)}</g>{[25,80,135].map(x=><g key={x}><rect x={x-13} y="14" width="26" height="22" rx="4" fill={colors[0]} fillOpacity=".3" stroke={colors[0]}/><circle cx={x} cy="128" r="11" fill={colors[3]} fillOpacity=".35" stroke={colors[3]}/></g>)}{!i&&<circle cx="80" cy="76" r="15" fill={colors[2]}/>}</svg><p>{l[i+2]}</p></div>)}</div><div style={{display:"flex",flexWrap:"wrap",gap:"12px",padding:"0 .8rem",fontSize:".8rem"}}>{[4,5,6].map((n,i)=><span key={n}><span style={{color:colors[[0,2,3][i]]}} aria-hidden="true">{i?"● ":"■ "}</span>{l[n]}</span>)}</div>{foot(l[7])}</>}
 {kind==="05-3"&&<><div style={grid}>{l.slice(0,6).map((s,i)=><div key={i} className="alice-infographic__compare" style={{textAlign:"center",borderColor:colors[i%5]}}><span className="scope-ep9-icon" style={{color:colors[i%5]}} aria-hidden="true">{["€","◷","▤","▥","☷","↗"][i]}</span><strong>{s}</strong></div>)}</div>{foot(l[6])}</>}
 {kind==="05-4"&&<><div className="scope-ep9-org"><div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">✓</span><strong>{l[0]}</strong><p>{l[1]}</p></div><svg viewBox="0 0 300 45" width="100%" aria-hidden="true" style={{maxHeight:45}}><path d="M150 0V15H75V42M150 15H225V42" stroke="currentColor" opacity=".65" fill="none" strokeWidth="1.5"/></svg></div><div style={grid}>{panel(2,3,"✓",0)}{panel(4,5,"⚠",2)}</div>{foot(l[6])}</>}
 {kind==="05-5"&&<>{comparison(5,["▣","✓"],[4,3])}{foot(l[10])}</>}
 {kind==="06-1"&&<>{comparison(4,["◎","▣"],[0,3])}{foot(l[8])}</>}
 {kind==="06-2"&&<>{timeline(5,["☷","▣","◉","▤","▶"])}{foot(l[10])}</>}
 {kind==="06-3"&&<>{comparison(5,["✓","◷"],[3,2])}{foot(l[10])}</>}
 {kind==="06-4"&&<><div className="alice-infographic__states">{l.slice(0,3).map((s,i)=><div key={i} className="alice-infographic__state" style={{borderColor:colors[[0,2,4][i]]}}><span className="scope-ep9-icon" style={{color:colors[[0,2,4][i]]}} aria-hidden="true">{["☷","◎","⚖"][i]}</span><strong>{s}</strong></div>)}</div><div className="scope-ep9-org"><span className="scope-ep9-arrow" aria-hidden="true">↓</span><div className="scope-ep9-node"><span className="scope-ep9-icon" aria-hidden="true">⚖</span><strong>{l[3]}</strong></div></div>{foot(l[4])}{foot(l[5])}</>}
 {kind==="06-5"&&<>{comparison(5,["◎","◉"],[3,2])}{foot(l[10])}</>}
 </figure>;
}

/** Servant: bilingual, conceptual visual guides (no numerical or diagnostic inference). */
const SERVANT_LAYOUTS:Record<string,string>={"01-1":"cards","01-2":"flow","01-3":"compare","02-1":"nested","02-2":"flow","02-3":"compare","03-1":"cycle","03-2":"flow","03-3":"compare","04-1":"cards","04-2":"cards","04-3":"cycle","05-1":"flow","05-2":"compare","05-3":"compare","06-1":"compare","06-2":"flow","06-3":"cards","07-1":"cards","07-2":"flow","07-3":"cards","08-1":"flow","08-2":"cards","08-3":"cards","09-1":"branch","09-2":"compare","09-3":"compare"};
export function servantInfographicData(item:InlinePostMedia){
 if(item.type!=="text"||item.format!=="rich")return null;
 const m=/^servant-native-(0[1-9])-(fr|en)-([1-3])$/.exec(item.id);if(!m)return null;
 const kind=m[1]+"-"+m[3],layout=SERVANT_LAYOUTS[kind],lines=paragraphs(item.body);
 if(!layout||lines.length<5||lines.length>13||lines.length%2!==1||lines.some(s=>!s))return null;
 const count=(lines.length-1)/2;
 if(layout==="compare"&&count!==2||layout==="branch"&&count!==4||layout==="cycle"&&count!==4||layout==="nested"&&count!==3)return null;
 return {kind,layout,locale:m[2] as "fr"|"en",lines};
}
// Public, credited editorial references. Browser loads the exact public image URLs; no server-side import host policy is changed.
const SERVANT_PHOTOS:Record<string,{url:string;alt:string}>={"sean":{"url":"https://www.apple.com/tv-pr/shows-and-films/s/servant/images/cast-photos/toby-kebbell/Servant_Toby_Kebbell_sh_cc.jpg.large_2x.jpg","alt":"Toby Kebbell — Sean Turner"},"dorothy":{"url":"https://www.apple.com/tv-pr/shows-and-films/s/servant/images/cast-photos/lauren-ambrose/Servant_Lauren_Ambrose_sh_cc.jpg.large_2x.jpg","alt":"Lauren Ambrose — Dorothy Turner"},"leanne":{"url":"https://www.apple.com/tv-pr/shows-and-films/s/servant/images/cast-photos/nell-tiger-free/Servant_Nell_Tiger_Free_sh_cc.jpg.large_2x.jpg","alt":"Nell Tiger Free — Leanne Grayson"},"george":{"url":"https://wherever-i-look.com/wp-content/uploads/2023/02/Boris-McGiver-as-Uncle-George-in-Servant-Season-4-Episode-7-Myth-scaled.jpg","alt":"Boris McGiver — George"}};
const SERVANT_PHOTO_PANELS:Record<string,(string|null)[]>={"04-1":["sean","dorothy","leanne"],"05-2":[null,"dorothy"],"06-1":["dorothy","sean"],"09-1":["george"]};
export function ServantInfographic({item}:{item:Extract<InlinePostMedia,{type:"text"}>}){
 const d=servantInfographicData(item);if(!d)return null;
 const {kind,layout,locale,lines:l}=d;
 const colors=["#81abd0","#b69ada","#d6aa66","#75bfae","#c97878"];
 const glyphs:Record<string,string[]>={"01-1":["♡","✦","⚖"],"02-1":["⌂","♡","◎"],"04-1":["◎","↗","☷"],"04-2":["◎","↗","☷"],"07-1":["◷","☷","♡"],"07-3":["♡","◷","♧","✚"],"08-2":["◎","?","▤"],"08-3":["⚖","♡","✦"],"09-1":["◎","✦","≋","→"]};
 const count=(l.length-1)/2;
 const icon=(i:number)=>glyphs[kind]?.[i]??["◎","↗","♧","✦","⚖","♡"][i];
 const photoFor=(i:number)=>{const key=SERVANT_PHOTO_PANELS[kind]?.[i];return key?SERVANT_PHOTOS[key]:null;};
 const hasPhotos=Boolean(SERVANT_PHOTO_PANELS[kind]);
 const panel=(i:number)=>{const photo=photoFor(i);return <div key={i} className="alice-infographic__compare" style={{borderColor:colors[i%5],minWidth:0}}>{photo&&<img className="scope-servant-character-photo" src={photo.url} alt={photo.alt} decoding="async" loading="lazy" referrerPolicy="no-referrer" style={{display:"block",width:"100%",maxWidth:kind==="09-1"?"260px":undefined,aspectRatio:kind==="09-1"?"16 / 9":"4 / 3",objectFit:"cover",objectPosition:"center 32%",borderRadius:".55rem",margin:"0 auto .65rem"}} onError={event=>{event.currentTarget.style.display="none";}}/>}<span className="scope-ep9-icon" style={{color:colors[i%5]}} aria-hidden="true">{icon(i)}</span><strong>{l[2*i]}</strong><p>{l[2*i+1]}</p></div>;};
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 145px),1fr))",gap:"12px",padding:".8rem"};
 const arrow=<span className="scope-ep9-arrow" aria-hidden="true">↓</span>;
 return <figure className={"alice-infographic scope-servant-infographic scope-servant-infographic--"+kind} aria-label={item.title}>
 <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{locale==="fr"?"REPÈRE VISUEL":"VISUAL GUIDE"}</span><strong>{item.title}</strong></figcaption>
 {(layout==="cards"||layout==="compare")&&<div style={grid}>{Array.from({length:count},(_,i)=>panel(i))}</div>}
 {layout==="flow"&&<ol className="scope-episode10-steps scope-episode10-timeline">{Array.from({length:count},(_,i)=><li key={i}><span className="scope-episode10-step-number" style={{color:colors[i%5]}} aria-hidden="true">{icon(i)}</span><div><strong>{l[2*i]}</strong><p>{l[2*i+1]}</p></div></li>)}</ol>}
 {layout==="nested"&&<><svg viewBox="0 0 320 180" width="100%" aria-hidden="true"><rect x="20" y="6" width="280" height="168" rx="20" fill={colors[0]} fillOpacity=".08" stroke={colors[0]} strokeWidth="2"/><rect x="68" y="40" width="184" height="120" rx="28" fill={colors[1]} fillOpacity=".10" stroke={colors[1]} strokeWidth="2"/><circle cx="160" cy="111" r="37" fill={colors[3]} fillOpacity=".18" stroke={colors[3]} strokeWidth="2"/><text x="160" y="28" textAnchor="middle" fill="currentColor" fontSize="13">{l[0]}</text><text x="160" y="61" textAnchor="middle" fill="currentColor" fontSize="13">{l[2]}</text><text x="160" y="115" textAnchor="middle" fill="currentColor" fontSize="12">{l[4]}</text></svg><div style={grid}>{[0,1,2].map(panel)}</div></>}
 {layout==="cycle"&&<><svg viewBox="0 0 320 158" width="100%" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".7"><path d="M183 22Q267 22 267 59M261 50L267 59L273 50"/><path d="M267 99Q267 136 183 136M192 130L183 136L192 142"/><path d="M137 136Q53 136 53 99M47 108L53 99L59 108"/><path d="M53 59Q53 22 137 22M128 16L137 22L128 28"/></g>{[[160,22],[267,79],[160,136],[53,79]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="19" fill={colors[i]} fillOpacity=".17" stroke={colors[i]}/><text x={x} y={y+5} textAnchor="middle" fill="currentColor" fontSize="14">{i+1}</text></g>)}</svg><div style={grid}>{[0,1,2,3].map(i=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i]}}><strong>{i+1}. {l[2*i]}</strong><p>{l[2*i+1]}</p></div>)}</div></>}
 {layout==="branch"&&<><div className="scope-ep9-org">{panel(0)}<svg viewBox="0 0 300 42" width="100%" style={{maxHeight:42}} aria-hidden="true"><path d="M150 0V15H75V40M150 15H225V40" stroke="currentColor" fill="none" opacity=".65"/></svg></div><div style={grid}>{panel(1)}{panel(2)}</div><div className="scope-ep9-org"><svg viewBox="0 0 300 42" width="100%" style={{maxHeight:42}} aria-hidden="true"><path d="M75 0V15H150V40M225 0V15H150" stroke="currentColor" fill="none" opacity=".65"/></svg>{panel(3)}</div></>}
 <p className="alice-infographic__footnote">{l[l.length-1]}</p>
 {hasPhotos&&<p className="alice-infographic__photo-credit">{locale==="fr"?"Crédit photographique : ":"Photo credit: "}{kind==="09-1"?<a href="https://wherever-i-look.com/tv-shows/servant-season-4-episode-7-myth-recap-review" target="_blank" rel="noopener noreferrer">Apple TV+ / Wherever I Look — Servant, S4E7</a>:<a href="https://www.apple.com/tv-pr/originals/servant/cast-crew/" target="_blank" rel="noopener noreferrer">Apple TV Press — Servant</a>}</p>}

 </figure>;
}
