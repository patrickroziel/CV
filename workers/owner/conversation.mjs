import {EditorialError} from "./config.mjs";
import {opaque,sha256} from "./crypto.mjs";
import {validateCard} from "./cards.mjs";
import {Buffer} from "node:buffer";
export const languages=["fr","en","pl","es"];
const stop=(code,status=409)=>{throw new EditorialError(code,code,status)};
export function progress(d){
 if(d.archived||d.test===true||d.technical===true||d.versions.fr?.slug?.startsWith("v2-test-"))return "archive";
 if(d.published?.domain&&d.published.revision===d.revision)return "published";
 if(!d.rich||!d.versions.fr)return "draft";
 if(d.approvedFr!==d.versions.fr.ref)return "approval";
 if(languages.some(l=>l!=="fr"&&d.versions[l]?.sourceFr!==d.approvedFr))return "translation";
 return "ready";
}
export function dashboard(docs,escape){
 const groups={draft:"Brouillons en cours",approval:"Validation française",translation:"Traductions en attente",ready:"Prêts à publier",published:"Déjà publiés",archive:"Archives et tests"};
 return '<a href="/studio?library=1">Bibliothèque historique</a>'+Object.entries(groups).map(([code,title])=>{
   const rows=Object.entries(docs).filter(([,d])=>progress(d)===code);
   return '<details'+(["published","archive"].includes(code)?"":" open")+'><summary>'+title+' ('+rows.length+')</summary>'+rows.map(([id,d])=>'<p><a href="?id='+escape(id)+'">'+escape(d.versions.fr?.title||id)+'</a> · r'+d.revision+'</p>').join("")+'</details>';
 }).join("");
}
export async function decision({name,args:a,principal:p,d,store,change,enabled}){
 if(!enabled||p?.subject!=="307225840"||!p.clientId||!p.scopes?.includes("editorial:publish"))stop("owner_consent_required",403);
 if(!d?.rich||d.revision!==a.revision)stop("conflict");
 const {id,revision}=a,actor=sha256(JSON.stringify([p.subject,p.clientId,p.grantId]));
 const state=progress(d);
 const base={id,revision,actor};
 if(name==="editorial_stage_card"){
   if(state!=="ready")stop("not_ready");
   const bytes=Buffer.from(a.jpeg,"base64");
   if(bytes.toString("base64")!==a.jpeg)stop("bad_base64");
   const image=await validateCard(new Blob([bytes],{type:"image/jpeg"}));
   const token=opaque();
   await store.write("studio-card-"+token,image,null);
   await store.write("studio-ticket-"+token,{id,revision,lang:a.lang,session:actor,expires:Date.now()+1800000},null);
   return {id,revision,lang:a.lang,token};
 }
 const french=(await store.read(d.versions.fr.ref))?.value;
 if(!french?.body)stop("missing_french");
 const frenchSha256=sha256(JSON.stringify([id,french]));
 const textSha256=sha256(french.body);
 if(name==="editorial_request_decision"){
   if(a.action==="approveFr"?state!=="approval":state!=="ready")stop("not_ready");
   const input={id,revision,lang:"fr",action:a.action};
   if(a.action==="release")for(const lang of languages){
     const token=a.cards?.[lang];
     if(!/^[\w-]{43}$/.test(token||""))stop("card_missing_"+lang);
     const t=(await store.read("studio-ticket-"+token))?.value;
     if(!t||t.id!==id||t.revision!==revision||t.lang!==lang||t.session!==actor||t.expires<=Date.now())stop("card_conflict_"+lang);
     input["ref_"+lang]="studio-card-"+token;
   }
   const ticket=opaque(),expires=Date.now()+600000;
   const confirmation=(a.action==="release"?"PUBLIER":"VALIDER FR")+" "+id+" r"+revision;
   await store.write("studio-decision-"+ticket,{...base,input,confirmation,expires,frenchSha256,textSha256},null);
   return {ticket,expires,frenchSha256,textSha256,confirmation,id,revision,title:d.versions.fr.title,action:a.action,domain:a.action==="release"?"patrickroziel.com":null,
     editions:Object.fromEntries(Object.entries(d.versions).map(([l,v])=>[l,{title:v.title,slug:v.slug,media:v.media}]))};
 }
 if(!/^[\w-]{43}$/.test(a.ticket))stop("invalid_ticket");
 const t=(await store.read("studio-decision-"+a.ticket))?.value;
 if(!t||t.frenchSha256!==frenchSha256||t.id!==id||t.revision!==revision||t.actor!==actor||t.expires<=Date.now()||t.confirmation!==a.confirmation||t.input.action!==a.action)stop("confirmation_mismatch",403);
 const result=await change(t.input,null,undefined,null,null,true,{actor,frenchSha256,textSha256,owner:p.subject,ticket:sha256(a.ticket)});
 const saved=(await store.read("studio-active"))?.value.docs[id];
 if(saved?.revision!==result.revision||(a.action==="release"&&saved.published?.domain!==true))stop("readback_required");
 return {...result,paths:a.action==="release"?saved.domainPaths:undefined,domainPublished:a.action==="release"};
}
