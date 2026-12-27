import { parseDocument } from "htmlparser2";
import type { InlinePostMedia } from "@/lib/types";
type TextMedia = Extract<InlinePostMedia, {type:"text"}>;
type Card = { label:string; detail:string; icon?:string };
type Bar = { label:string; value:number; display:string; icon?:string };
type Guide = { kind:"bars"; rows:Bar[]; note?:string } | {kind:"cards"|"timeline"|"triangle"; rows:Card[]; note?:string} | {kind:"crystal"; labels:string[]; note?:string} | {kind:"pie"; rows:Bar[]; note?:string};
const colors=["#9ac9eb","#80d0c0","#efce8b","#c2a9ea","#efa8a2"];
function plain(node:{type:string;data?:string;children?:unknown[]}):string {
 return node.type==="text" ? node.data??"" : (node.children??[]).map(n=>plain(n as typeof node)).join("");
}
function split(line:string, delimiter:string):[string,string]{
 const i=line.indexOf(delimiter);return i<0?[line,""]:[line.slice(0,i).trim(),line.slice(i+delimiter.length).trim()];
}
export function nativeInfographicData(item:InlinePostMedia):Guide|null{
 if(item.type!=="text"||item.format!=="rich")return null;
 const lines=parseDocument(item.body).children.filter(n=>n.type==="tag"&&n.name==="p").map(n=>plain(n).trim());
 const legacy=/^sel-(salinite|cristal|alchimie|electrolytes|medicaments|bible|symboles)-(fr|en|pl|es)$/.exec(item.id);
 if(legacy){
  const k=legacy[1];
  if(k==="salinite"&&lines.length===9){
   const values=[0.9,3.5,3.8,34],icons=["✚","≋","≋","◇"];
   return {kind:"bars",rows:values.map((value,i)=>{const [label,display]=split(lines[i*2],":");return {label,display,value,icon:icons[i]};}),note:lines[8]};
  }
  if(k==="cristal"&&lines.length===10)return {kind:"crystal",labels:[lines[0],lines[4].replace(/^↓\s*/,""),lines[8]],note:lines[9]};
  if(k==="alchimie"&&lines.length===7){
   const labels=lines[3].split(/\s{2,}/),details=lines[4].split(/\s{2,}/);
   if(labels.length!==2||details.length!==2)return null;
   return {kind:"triangle",rows:[{label:lines[0].replace(/^🜍\s*/u,""),detail:lines[1],icon:"sulfur"},{label:labels[0].replace(/^☿\s*/u,""),detail:details[0],icon:"mercury"},{label:labels[1].replace(/^🜔\s*/u,""),detail:details[1],icon:"salt"}],note:lines[6]};
  }
  const counts:Record<string,number>={electrolytes:5,medicaments:4,bible:4,symboles:7};
  if(lines.length!==counts[k])return null;
  const body=k==="medicaments"?lines.slice(0,-1):lines;
  const icons:Record<string,string[]>={electrolytes:["Na⁺","Cl⁻","K⁺","Mg²⁺","Ca²⁺"],medicaments:["☾","✚","⚖"],bible:["◇","✦","≋","▥"],symboles:["◇","▧","≋","⛨","⚖","▥","↗"]};
  return {kind:"cards",rows:body.map((line,i)=>{const [label,detail]=split(line,k==="symboles"?"→":":");return {label,detail,icon:icons[k]?.[i]};}),note:k==="medicaments"?lines[3]:undefined};
 }
 // Generic authoring contract: dedicated IDs and plain paragraphs; no arbitrary CSS or executable markup.
 const match=/^viz-(bars|pie|cards|timeline|triangle)-[a-z0-9-]+-(fr|en|pl|es)$/.exec(item.id);
 if(!match||lines.length<2||lines.length>25)return null;
 const kind=match[1];
 const note=lines[lines.length-1];const entries=lines.slice(0,-1);
 if(kind==="bars"||kind==="pie"){
  const rows:Bar[]=[];
  for(const entry of entries){const [label,num,display,icon]=entry.split("|").map(s=>s.trim());const value=Number(num);if(!label||!num||!display||!Number.isFinite(value)||value<0)return null;rows.push({label,value,display,icon});}
  return rows.some(row=>row.value>0)?{kind,rows,note}:null;
 }
 if(kind==="triangle"&&entries.length!==3)return null;
 const rows=entries.map(entry=>{const [label,detail,icon]=entry.split("|").map(s=>s.trim());return {label,detail,icon};});
 if(rows.some(row=>!row.label||!row.detail))return null;
 return {kind:kind as "cards"|"timeline"|"triangle",rows,note};
}
function SymbolIcon({icon,color}:{icon?:string;color:string}){
 const paths:Record<string,string>={sulfur:"M20 5 L8 25 H32 Z M20 25 V38 M13 32 H27",mercury:"M8 3 Q20 20 32 3 M20 31 V44 M13 38 H27",salt:"M5 22 H35"};
 if(icon&&paths[icon])return <svg viewBox="0 0 40 46" width="38" height="44" aria-hidden="true" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">{icon!=="sulfur"&&<circle cx="20" cy="22" r={icon==="salt"?15:9}/>}<path d={paths[icon]}/></svg>;
 return <span aria-hidden="true" style={{color,fontSize:"1.35rem",fontWeight:650}}>{icon||"✦"}</span>;
}
const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,150px),1fr))",gap:12,padding:"1rem"};
export function NativeInfographic({item}:{item:TextMedia}){
 const d=nativeInfographicData(item);if(!d)return null;
 const locale=item.id.split("-").pop();
 const heading=locale==="fr"?"REPÈRE VISUEL":locale==="pl"?"ILUSTRACJA":locale==="es"?"GUÍA VISUAL":"VISUAL GUIDE";
 const panel=(r:Card,i:number)=><div key={i} className="alice-infographic__compare" style={{borderColor:colors[i%5],background:"var(--alice-panel)",display:"grid",gap:8,alignContent:"start"}}><SymbolIcon icon={r.icon} color={colors[i%5]}/><strong>{r.label}</strong><p>{r.detail}</p></div>;
 return <figure className="alice-infographic native-infographic" aria-label={item.title}>
 <figcaption className="alice-infographic__heading"><span className="alice-infographic__eyebrow">{heading}</span><strong>{item.title}</strong></figcaption>
 {d.kind==="bars"&&<div className="alice-infographic__bars" style={{padding:"1rem"}}>{d.rows.map((r,i)=><div key={i} style={{display:"grid",gridTemplateColumns:"36px minmax(0,1fr)",alignItems:"center",gap:12}}><span style={{display:"grid",placeItems:"center",borderRadius:10,background:"var(--alice-panel)",minHeight:36}}><SymbolIcon icon={r.icon} color={colors[i%5]}/></span><div style={{minWidth:0}}><div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:6,marginBottom:6}}><strong>{r.label}</strong><strong style={{color:colors[i%5]}}>{r.display}</strong></div><div className="alice-infographic__track" style={{height:10}}><i style={{width:100*r.value/Math.max(...d.rows.map(x=>x.value))+"%",background:colors[i%5]}}/></div></div></div>)}</div>}
 {d.kind==="pie"&&<div style={{padding:"1rem"}}><div role="img" aria-label={d.rows.map(r=>r.label+" "+r.display).join(", ")} style={{width:"min(100%,180px)",aspectRatio:"1",margin:"0 auto 1rem",borderRadius:"50%",background:"conic-gradient("+d.rows.map((r,i)=>{const total=d.rows.reduce((n,x)=>n+x.value,0);const start=d.rows.slice(0,i).reduce((n,x)=>n+x.value,0)/total*100;return colors[i%5]+" "+start+"% "+(start+r.value/total*100)+"%";}).join(",")+")"}}/>{d.rows.map((r,i)=><p key={i}><span style={{color:colors[i%5]}}>● </span>{r.label} · {r.display}</p>)}</div>}
 {d.kind==="cards"&&<div style={grid}>{d.rows.map(panel)}</div>}
 {d.kind==="timeline"&&<ol className="scope-episode10-steps scope-episode10-timeline">{d.rows.map((r,i)=><li key={i}><span className="scope-episode10-step-number"><SymbolIcon icon={r.icon||String(i+1)} color={colors[i%5]}/></span><div><strong>{r.label}</strong><p>{r.detail}</p></div></li>)}</ol>}
 {d.kind==="triangle"&&<div style={{padding:"1rem",position:"relative"}}><svg viewBox="0 0 320 190" width="100%" aria-hidden="true" style={{maxHeight:190,display:"block"}}><path d="M160 35 L65 155 L255 155 Z" fill="none" stroke="#9ac9eb" strokeOpacity=".6" strokeDasharray="4 5"/>{[[160,35],[65,155],[255,155]].map(([x,y],i)=><g key={i} transform={"translate("+x+" "+y+")"}><circle r="30" fill={colors[i]} fillOpacity=".15" stroke={colors[i]}/><text textAnchor="middle" y="6" fill={colors[i]} fontSize="18">{i+1}</text></g>)}</svg><div style={grid}>{d.rows.map((r,i)=>panel({...r,label:(i+1)+". "+r.label},i))}</div></div>}
 {d.kind==="crystal"&&<div style={{padding:"1rem"}}><svg viewBox="0 0 320 150" width="100%" aria-hidden="true" style={{maxHeight:220,display:"block"}}>{Array.from({length:16},(_,i)=>{const a=(Math.floor(i/4)+i%4)%2;const x=20+(i%4)*25,y=26+Math.floor(i/4)*25;return <g key={i}><circle cx={x} cy={y} r="11" fill={colors[a]}/><text x={x} y={y+3} textAnchor="middle" fill="#102b45" fontSize="8" fontWeight="bold">{a?"Cl⁻":"Na⁺"}</text></g>;})}<path d="M125 65H180M170 58L180 65L170 72" fill="none" stroke="#d7e8f3" strokeWidth="2"/>{[[213,23],[284,20],[249,62],[300,82],[208,109],[273,121]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="13" fill={colors[i%2]}/><text x={x} y={y+3} textAnchor="middle" fill="#102b45" fontSize="9" fontWeight="bold">{i%2?"Cl⁻":"Na⁺"}</text></g>)}</svg><div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,textAlign:"center",alignItems:"start"}}>{d.labels.map((label,i)=><p key={i}>{label}</p>)}</div></div>}
 {d.note&&<p className="alice-infographic__footnote">{d.note}</p>}
 </figure>;
}
