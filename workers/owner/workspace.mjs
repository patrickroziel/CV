import {dashboard} from "./conversation.mjs";
import {originals} from "../../scripts/source-paths.mjs";
import {routes} from "../../scripts/seo-approved.mjs";
import {extra} from "../../scripts/reserved-pages.mjs";
const reservedPaths=new Set([...routes,...extra]);
import {studioCards,validateCard} from "./cards.mjs";
import {asset,v2Session,validateEdition,renderEdition} from "./v2.mjs";
import {renderRich} from "./rich.mjs";
import {opaque,sha256} from "./crypto.mjs";
import {Buffer} from "node:buffer";
import {EditorialError} from "./config.mjs";
const chapterId="876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const langs=["fr","en","pl","es"];
const fail=(code="invalid",status=400)=>{throw new EditorialError(code,code,status)};
const text=(s,n)=>{if(typeof s!=="string"||!s.trim()||s.length>n)fail();return s};
const no=()=>fail("missing",404);
const schema=(name,description,properties={},required=[],write=false)=>({name,description,inputSchema:{type:"object",properties,required,additionalProperties:false},annotations:{readOnlyHint:!write,destructiveHint:false,openWorldHint:false},securitySchemes:[{type:"oauth2",scopes:write?["editorial:read","sandbox:draft"]:["editorial:read"]}]});
const id={type:"string",format:"uuid"},lang={type:"string",enum:langs};
export const tools=[
 schema("source_preview","Aperçu HTML privé assaini et paginé de la source ou du brouillon. Ne publie rien.",{id,lang,offset:{type:"integer",minimum:0},draft:{type:"boolean"}},["id","lang"]),
 schema("source_correct","Corriger une occurrence de texte unique du brouillon français privé en conservant les balises. Nouvelle validation requise.",{id,revision:{type:"integer",minimum:1},before:{type:"string",maxLength:4000},after:{type:"string",maxLength:4000}},["id","revision","before","after"],true),
 schema("source_list","Identifiants et langues de la projection publique figée."),
 schema("source_read","Lire un segment HTML de la source figée sans modifier le contenu.",{id,lang,offset:{type:"integer",minimum:0}},["id","lang"]),
 schema("source_draft","Copier le français de la projection en brouillon privé, sans écrasement ni publication.",{id,hash:{type:"string",pattern:"^[a-f0-9]{64}$"}},["id","hash"],true),
 schema("editorial_identity","Vérifier le compte propriétaire du bac Cloudflare."),
 schema("sandbox_list","Lister les essais isolés et leurs révisions."),
 schema("sandbox_get","Lire une édition de test.",{id,lang},["id","lang"]),
 schema("sandbox_cover","Préparer une couverture PNG/JPEG de test en base64, sans métadonnées privées, jusqu’à 450 000 octets. Publication réservée au propriétaire.",{id,revision:{type:"integer",minimum:1},data:{type:"string",maxLength:600000}},["id","revision","data"],true),
 schema("sandbox_save","Créer ou corriger un brouillon Cloudflare en texte simple. Pour créer, omettre id et utiliser revision 0. Français en premier. Attendre la validation personnelle de cette version dans le studio avant toute traduction intégrale EN, PL et ES. Une édition par appel. La publication nécessite une action dans le back-office.",{id,lang,revision:{type:"integer",minimum:0},title:{type:"string",maxLength:200},body:{type:"string",maxLength:150000}},["lang","revision","title","body"],true)
];
export function workspace({bundle,domainEnabled=false,cardsEnabled=false,source,store,esc,html,go,head,base,admin,sessionKey,read,cookie}){
 // Legacy visible documents have no separate snapshot until the next mutation.
 const snapshotOf=d=>({cards:d.cards,publishedAt:d.publishedAt,section:d.section,rich:d.rich,revision:d.revision,versions:d.versions,pages:d.pages,cover:d.cover,visible:true});
 const live=d=>d?.published??(d?.visible?snapshotOf(d):null);
 const approved=d=>!!d?.versions.fr && d.approvedFr===d.versions.fr.ref;
 const missing=d=>langs.slice(1).filter(l=>!approved(d)||d.versions[l]?.sourceFr!==d.approvedFr);
 const status=d=>({frenchApproved:approved(d),translationsRequired:missing(d)});
 async function originalCover(key,d){
   if(!d?.source||d.cover||!d.rich)return null;
   const src=await source.read(key,"fr");
   if(src.hash!==d.source.hash||src.revision!==d.source.revision)fail("source_changed",409);
   if(!src.meta.bookCoverUrl)return null;
   const u=new URL(src.meta.bookCoverUrl);
   if(!((u.origin==="https://patrickroziel.com"&&/^\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160}$/.test(u.pathname))||(u.origin==="https://media.patrickroziel.com"&&u.pathname.startsWith("/patrick-roziel/")))||u.username||u.password||u.search||u.hash)fail("source_cover",409);
   return u.href;
 }
 const current=()=>store.read("studio-active");
 const fresh=async()=>{const r=await current();return {docs:r?.value.docs||{},etag:r?.etag||null}};
 async function stage(name,value){const k="studio-"+name+"-"+opaque();await store.write(k,value,null);return k}
 async function change(input,original=null,creationId,rich,translation,personal=false,audit=null){
   const {docs,etag}=await fresh();
   const releasing=input.action==="release";
   const action=releasing?"publish":input.action,create=(!input.id||!!original)&&input.revision===0&&action==="save";
   const key=original?.id??creationId??(create?crypto.randomUUID():input.id);
   if(create&&docs[key])fail("conflict",409);
   if(typeof key!=="string"||!uuid.test(key)||(!create&&!docs[key]))no();
   if(create&&Object.keys(docs).length>=150)fail("limit");
   const old=docs[key]||{revision:0,versions:{},visible:false};
   if(old.revision!==input.revision)fail("conflict",409);
   const doc={...old,versions:{...old.versions},revision:old.revision+1};
   if(audit)doc.lastDecision={...audit,action:input.action,revision:old.revision,time:Date.now()};
   if(rich){doc.section=rich.section;doc.rich=true}
   if(original)doc.source={section:original.section,revision:original.revision,hash:original.hash};
   doc.published=live(old);
   if(action==="stageChapter"){
     if(!cardsEnabled||key!==chapterId||old.source?.section!=="notes"||!old.cover||old.revoked?.includes(old.cover)||!approved(old)||missing(old).length)fail("chapter_incomplete",409);
     const slugs={fr:"chapitre-2-comment-savoir-ce-que-lon-ne-sait-pas-encore",en:"chapter-2-how-can-we-know-what-we-dont-yet-know",pl:"rozdzial-2-skad-wiedziec-to-czego-sie-jeszcze-nie-wie",es:"capitulo-2"};
     const pages={},cards={},versions={};
     for(const l of langs){
       const src=await source.draft(key,l);
       if(src.revision!==old.source.revision||((l==="fr"||src.templateOnly)&&src.hash!==old.source.hash))fail("source_changed",409);
       const v=old.versions[l],edition=(await store.read(v.ref)).value;
       const result=renderRich(src,{...edition,cover:true});
       if(result.stats.unsupported||result.stats.unresolved)fail("render_incomplete",409);
       const slug=slugs[l];
       versions[l]={...v,slug,category:"Livre",subtitle:edition.subtitle??src.edition.subtitle??""};
       pages[l]={source:v.ref,rich:true,ref:await stage("page",{html:result.html,slug,title:esc(edition.title)})};
       cards[l]=await stage("card",await validateCard(input["card_"+l]));
     }
     doc.candidate={visible:true,rich:true,section:"notes",revision:doc.revision,cover:old.cover,versions,pages,cards};
   }else if(action==="unstageChapter"&&old.candidate){doc.candidate=null}
   else if(action==="withdraw"){doc.visible=false;doc.published=null}
   else if(action==="revokeCover"&&doc.published?.cover){
     const ref=doc.published.cover;
     doc.revoked=[...new Set([...(old.revoked||[]),ref])];
     if(doc.cover===ref)doc.cover=null;
     delete doc.cards;doc.published={...doc.published,cards:null,cover:null,revision:doc.revision};
   }
   else if(action==="placement"&&rich?.editions&&old.rich){
     for(const [l,e] of Object.entries(rich.editions)){
       const ref=await stage("edition",e);
       doc.versions[l]={...old.versions[l],ref,media:e.inlineMedia.filter(m=>m.type!=="text").map(m=>m.id)};
     }
     delete doc.approvedFr;
     doc.pendingPlacement=doc.versions.fr.ref;
   }else if(action==="approveFr"&&input.lang==="fr"&&old.versions.fr){
     doc.approvedFr=old.versions.fr.ref;
     if(old.pendingPlacement===doc.approvedFr){
       for(const l of langs.slice(1))if(old.versions[l])doc.versions[l]={...old.versions[l],sourceFr:doc.approvedFr};
       delete doc.pendingPlacement;
     }
   }
   else if(action==="publish"){
     if(releasing){
       if(!personal||!domainEnabled||!cardsEnabled||!old.rich||!["notes","scope","lights"].includes(old.section))fail("forbidden",403);
       if(old.source){
         const src=await source.read(key,"fr");
         if(src.hash!==old.source.hash||src.revision!==old.source.revision||originals[key]?.section!==old.section)fail("source_changed",409);
         if(!doc.cover&&src.meta.bookCoverUrl){
           const u=new URL(src.meta.bookCoverUrl);
           if(!((u.origin==="https://patrickroziel.com"&&u.pathname.startsWith("/api/editorial/assets/"))||(u.origin==="https://media.patrickroziel.com"&&u.pathname.startsWith("/patrick-roziel/")))||u.username||u.password||u.search||u.hash)fail("source_cover",409);
           doc.sourceCover=u.href;
         }
       }
       for(const l of langs){
         const slug=old.versions[l]?.slug;
         const path=(l==="en"?"":"/"+l)+"/"+old.section+"/"+slug;
         const frozen=old.source&&originals[key][l];
         if(!slug||slug.startsWith("v2-test-")||(frozen?slug!==frozen:reservedPaths.has(path)))fail("reserved_path",409);
         for(const [other,d] of Object.entries(docs)){
           const prev=d.domainPaths?.[l];
           if(prev&&(other===key?prev!==path:prev===path))fail("path_conflict",409);
         }
         doc.domainPaths={...doc.domainPaths,[l]:path};
       }
     }else if(old.published?.domain)fail("public_revision",409);
     if(old.source&&!releasing)fail("rich_preview_required",409);
     if(!approved(old)||missing(old).length)fail("translations_required",409);
   }

   else if(action==="save"&&langs.includes(input.lang)){
      if(input.lang!=="fr"&&!approved(old))fail("approval_required",409);
      const title=text(input.title,200),body=text(input.body,150000);
      // Only compare the current working edition. Never reuse a withdrawn snapshot.
      const prior=old.versions[input.lang];
      let template;
      if(old.source&&!rich){
        const src=await source.read(key,"fr");
        if(src.hash!==old.source.hash||src.revision!==old.source.revision)fail("source_changed",409);
        // Keep each historical edition's own note keys, anchors and markup.
        const localized=input.lang==="fr"?src:await (source.draft||source.read)(key,input.lang);
        template=localized;
        if(localized.templateOnly&&localized.hash!==src.hash)fail("source_changed",409);
        if(localized.revision!==src.revision)fail("source_changed",409);
        const structure=t=>JSON.stringify(t.match(/<[^>]*>|\[\[(?:NOTE|MEDIA):[^\]]+\]\]/g)||[]);
        if(structure(body)!==structure(localized.edition.description))fail("structure_changed",409);
      }
      const priorValue=prior?(await store.read(prior.ref))?.value:null;
      if(prior&&!priorValue)no();
      const edition=rich?.edition??{...priorValue,title,body};
      if(template&&input.lang!=="fr"){
        const baseEdition=template.edition;
        if(translation?.subtitle!==undefined)edition.subtitle=translation.subtitle;
        if(translation?.explanatoryNotes!==undefined)edition.explanatoryNotes=translation.explanatoryNotes;
        if(template.templateOnly&&baseEdition.subtitle?.trim()&&!edition.subtitle?.trim())fail("translated_subtitle_required",409);
        const expected=baseEdition.explanatoryNotes||[];
        const notes=edition.explanatoryNotes;
        if(template.templateOnly||notes){
          if(expected.length!==(notes||[]).length||new Set((notes||[]).map(n=>n.id)).size!==expected.length)
            fail("translated_notes_required",409);
          for(const n of expected){
            const item=notes.find(x=>x.id===n.id);
            if(!item?.body?.trim()||(item.sourceUrl||"")!==(n.sourceUrl||""))fail("translated_notes_required",409);
          }
        }
        if(template.templateOnly){
          const {stats}=renderRich(template,{...edition,cover:!!doc.cover});
          if(stats.unresolved||stats.unsupported)fail("render_incomplete",409);
        }
      }
      if(doc.rich){
        const fr=input.lang!=="fr"?(await store.read(old.versions.fr.ref))?.value:null;
        if(input.lang!=="fr"&&!fr)no();
        validateEdition(edition,fr);
      }
      if(prior?.title===title&&(input.lang==="fr"||prior.sourceFr===old.approvedFr)){
        const previous=priorValue;
        if(JSON.stringify(previous)===JSON.stringify(edition)){
          if((await current())?.etag!==etag)fail("conflict",409);
          return {...status(doc),id:key,revision:old.revision,visible:!!live(old),publishedRevision:live(old)?.revision??null};
        }
      }
      const ref=await stage("edition",edition);
      doc.versions[input.lang]={title,ref};
      if(doc.rich){
        const v=doc.versions[input.lang];
        v.media=(edition.inlineMedia||[]).filter(m=>m.type!=="text").map(m=>m.id);
        v.slug=edition.slug;v.coverVideo=!!edition.coverVideoUrl;
      }
      delete doc.pendingPlacement;
      if(input.lang==="fr")delete doc.approvedFr;
      else doc.versions[input.lang].sourceFr=old.approvedFr;
   }else if(action==="restore"&&old.previous){
      const backup=(await store.read(old.previous))?.value;
      if(!backup)no();
      delete doc.pendingPlacement;doc.versions=backup.versions;doc.rich=!!backup.rich;doc.section=backup.section;delete doc.approvedFr;doc.cover=doc.revoked?.includes(backup.cover)?null:backup.cover;
   }else if(action==="cover"){
      const file=input.file;
      if(!file?.size||file.size>1500000)fail();
      const bytes=Buffer.from(await file.arrayBuffer());
      const mime=bytes.subarray(0,8).toString("hex")==="89504e470d0a1a0a"?"image/png":bytes.subarray(0,3).toString("hex")==="ffd8ff"?"image/jpeg":null;
      if(!mime)fail("image_required");
      doc.cover=await stage("cover",{mime,data:bytes.toString("base64")});
   }else fail();
   // Only the changed document is materialized. Reuse unchanged language fragments.
   if(action==="publish"){
     delete doc.cards;
     if(cardsEnabled&&doc.rich){
       if(releasing&&input.ref_fr){
         doc.cards={};
         for(const l of langs){
           const ref=input["ref_"+l];
           if(!/^studio-card-[a-zA-Z0-9_-]{43}$/.test(ref))fail("card_reference_"+l,409);
           const ticket=(await store.read("studio-ticket-"+ref.slice(12)))?.value;
           if(!ticket||ticket.id!==key||ticket.revision!==old.revision||ticket.lang!==l||ticket.expires<Date.now()||ticket.session!==(audit?.actor??sha256(sessionKey)))fail("card_expired_"+l,409);
           doc.cards[l]=ref;
         }
       }else{
       const checked=await Promise.all(langs.map(l=>validateCard(input["card_"+l])));
       doc.cards={};
       for(const [i,l] of langs.entries())doc.cards[l]=await stage("card",checked[i]);
       }
     }
     const pages={},loaded={};
     const french=doc.rich?(await store.read(doc.versions.fr.ref))?.value:null;
     if(doc.rich&&!french)no();
     for(const [language,version] of Object.entries(doc.versions)){
       const prior=old.pages?.[language];
       if((!releasing||prior?.reader)&&prior?.source===version.ref&&!!prior.rich===!!doc.rich){pages[language]=prior;continue}
       const data=language==="fr"&&french?french:(await store.read(version.ref)).value;
       loaded[language]=data;
       if(doc.rich){
         validateEdition(data,language==="fr"?null:french);
         const result=renderEdition(data,language);
         if(result.stats.unsupported||result.stats.unresolved)fail("render_incomplete",409);
         const fragment={title:esc(data.title),html:result.html,...(releasing?result.readerFields():{}),slug:data.slug,author:esc(data.author??"")};
         pages[language]={source:version.ref,reader:releasing,rich:true,ref:await stage("page",fragment)};
         continue;
       }
       const {title,body}=data;
       const fragment={title:esc(title),body:esc(body).replaceAll("\n","<br>")};
       pages[language]={source:version.ref,ref:await stage("page",fragment)};
     }
     doc.pages=pages;
     if(doc.cover&&doc.revoked?.includes(doc.cover))fail("revoked",409);
     // Freeze only display data from the approved revision. Draft changes must
     // not mutate a previous publication through a shared version object.
     if(doc.rich){
       const versions={};
       for(const [language,v] of Object.entries(doc.versions)){
         const e=loaded[language]??(language==="fr"?french:(await store.read(v.ref))?.value);
         if(!e)no();
         const summary=e.body.replace(/<[^>]*>|\[\[(?:NOTE|MEDIA):[^\]]+\]\]/g," ").replace(/\s+/g," ").trim().slice(0,420);
         const assets=[];
         for(const [url,kind] of [[e.coverVideoUrl,"video"],[e.coverVideoPoster,"image"],...(e.inlineMedia||[]).flatMap(m=>[[m.url,m.type],[m.posterUrl,"image"]])]){
           const match=asset(url);
           if(!match)continue;
           if(match[1]!==key||!["image","video"].includes(kind))fail("asset_owner",409);
           if(language==="fr"){
             const file=(await store.read("studio-asset-"+match[2]))?.value;
             if(file?.id!==key||!file.mime.startsWith(kind+"/"))fail("asset_missing",409);
           }
           assets.push(match[2]);
         }
         const visuals=(e.inlineMedia||[]).filter(m=>["image","video"].includes(m.type)&&
           /^https:\/\/media\.patrickroziel\.com\/patrick-roziel\//.test(m.url)||asset(m.url)).map(m=>({id:m.id,url:m.url,kind:m.type,caption:m.caption||""}));
         versions[language]={...v,assets,visuals,author:e.author||"",summary,subtitle:e.subtitle||"",rubricId:french.rubricId,workId:french.workId,category:french.category||"",collection:french.collection||"",coverVideoUrl:e.coverVideoUrl||"",poster:e.coverVideoPoster||""};
       }
       doc.versions=versions;
     }
     doc.publishedAt=old.publishedAt||new Date().toISOString();
     doc.published=snapshotOf(doc);
     if(releasing){doc.published.domain=true;if(!doc.cover&&doc.sourceCover)doc.published.sourceCover=doc.sourceCover}
   }
   if(old.revision)doc.previous=await stage("revision",old);
   // Older readers must never expose an unapproved working version.
   doc.visible=action==="publish";
   docs[key]=doc;
   const index=Object.entries(docs).map(([id,d])=>[id,live(d)]).filter(([,d])=>d).map(([id,d])=>({id,revision:d.revision,titles:Object.fromEntries(Object.entries(d.versions).map(([k,v])=>[k,v.title])),cover:!!d.cover}));
   await store.write("studio-active",{docs,index},etag);
   return {...status(doc),id:key,revision:doc.revision,visible:!!live(doc),publishedRevision:live(doc)?.revision??null};
 }
 async function importDraft(id,hash){
   const src=await source.read(id,"fr");
   if(hash!==src.hash)fail("source_changed",409);
   return change({revision:0,action:"save",lang:"fr",title:src.edition.title,body:src.edition.description},src);
 }
 async function segment(id,lang,offset=0){
   const src=await source.read(id,lang);
   const {edition,hash,revision,section}=src;
   if(!Number.isSafeInteger(offset)||offset<0||offset>edition.description.length)fail();
   return {id,lang,section,sourceRevision:revision,hash,previewStats:offset===0?renderRich(src).stats:undefined,title:edition.title,subtitle:edition.subtitle,offset,length:edition.description.length,html:edition.description.slice(offset,offset+4096)};
 }
 async function preview(id,lang,draft=false,offset=0){
   const src=await (draft&&source.draft?source.draft:source.read)(id,lang);
   let working,rev;
   if(draft){
     const {docs,etag}=await fresh();
     const d=docs[id],v=d?.versions[lang];
     if(!d?.source||!v||d.source.revision!==src.revision)no();
     const saved=await store.read(v.ref);
     if(!saved)no();
     working={...saved.value,cover:!!d.cover};rev=d.revision;
     if((await current())?.etag!==etag)fail("conflict",409);
   }
   const {html,stats}=renderRich(src,working);
   if(!Number.isSafeInteger(offset)||offset<0||offset>html.length)fail();
   return {id,lang,draft,revision:rev,stats,length:html.length,offset,html:html.slice(offset,offset+4096)};
 }
 const v2=v2Session({bundle,originalCover,domainEnabled,store,fresh,live,approved,status,change,source,base,cardsEnabled});
 async function call(name,args,scopes){
   if(name==="source_preview")return preview(args.id,args.lang,args.draft===true,args.offset);
   if(name==="source_correct"){
     if(!scopes.includes("sandbox:draft"))fail("insufficient_scope",403);
     const {docs}=await fresh(),d=docs[args.id];
     if(!d?.source||!d.versions.fr)no();
     if(d.revision!==args.revision)fail("conflict",409);
     const before=text(args.before,4000),after=text(args.after,4000);
     if(/[<>]|\[\[|\]\]/.test(before+after))fail();
     const {body,title}=(await store.read(d.versions.fr.ref)).value;
     const i=body.indexOf(before);
     if(i<0||i!==body.lastIndexOf(before))fail("ambiguous",409);
     const corrected=body.slice(0,i)+after+body.slice(i+before.length);
     return change({id:args.id,revision:d.revision,action:"save",lang:"fr",title,body:corrected});
   }
   if(name==="source_list")return source.list();
   if(name==="source_read")return segment(args.id,args.lang,args.offset);
   if(name==="source_draft"){
     if(!scopes.includes("sandbox:draft"))fail("insufficient_scope",403);
     return importDraft(args.id,args.hash);
   }
   if(name==="sandbox_cover"){
     if(!scopes.includes("sandbox:draft"))fail("insufficient_scope",403);
     const data=text(args.data,600000);
     const bytes=Buffer.from(data,"base64");
     if(bytes.toString("base64")!==data)fail();
     return change({id:args.id,revision:args.revision,action:"cover",file:new Blob([bytes])});
   }
   if(name==="sandbox_save"){
     if(!scopes.includes("sandbox:draft"))fail("insufficient_scope",403);
     return change({...args,action:"save"});
   }
   const {docs}=await fresh();
   if(name==="sandbox_list")return Object.entries(docs).map(([id,d])=>({id,revision:d.revision,visible:!!live(d),publishedRevision:live(d)?.revision??null,...status(d),hasDraftCover:!!d.cover,languages:Object.keys(d.versions)}));
   if(name==="sandbox_get"&&uuid.test(args.id)&&langs.includes(args.lang)){
     const d=docs[args.id],v=d?.versions[args.lang];
     if(!d)return segment(args.id,args.lang);
     if(!v)no();
     return {id:args.id,revision:d.revision,visible:!!live(d),publishedRevision:live(d)?.revision??null,...status(d),hasDraftCover:!!d.cover,edition:(await store.read(v.ref)).value};
   }
   no();
 }
 const csrf=sha256("studio:"+sessionKey);
 const form=items=>'<form method="post" enctype="multipart/form-data"><input type="hidden" name="csrf" value="'+csrf+'">'+items+'</form>';
 const button=(action,label)=>'<button name="action" value="'+action+'">'+label+'</button>';
 function richPage(src,working,cover){
   const rendered=src.entry?renderEdition(src.entry,src.lang):renderRich(src,working);
   return html((cover?'<img alt="Couverture" src="?id='+src.id+'&amp;cover=1">':"")+rendered.html,{"content-security-policy":"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; media-src https://media.patrickroziel.com https://patrickroziel.com/api/editorial/assets/; img-src 'self' https://media.patrickroziel.com https://patrickroziel.com/api/editorial/assets/ https://encrypted-tbn0.gstatic.com/images https://assets.nicematin.com/articles/ https://i.scdn.co/image/ https://www.clashmusic.com/wp-content/uploads/","referrer-policy":"no-referrer"});
 }
 async function route(req,url){
   const edit=url.pathname==="/studio";
   const isPost=req.method==="POST";
   if(edit&&!await admin())return isPost?no():go("/login");
   let input={};
   if(isPost){
     if(req.headers.get("origin")!==base)fail("origin",403);
     const limit=edit?1700000:5000;
     const length=req.headers.get("content-length");
     if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))fail("size",413);
     // HTTP/2 can omit Content-Length. Bound the actual stream before parsing.
     const reader=req.body?.getReader();
     if(!reader)fail("body",400);
     const chunks=[];
     let size=0;
     while(true){
       const {done,value}=await reader.read();
       if(done)break;
       size+=value.byteLength;
       if(size>limit){void reader.cancel().catch(()=>{});fail("size",413)}
       chunks.push(value);
     }
     if(length!==null&&Number(length)!==size)fail("size",400);
     try{
       const fields=await new Response(new Blob(chunks),{headers:{"content-type":req.headers.get("content-type")||""}}).formData();
       input=Object.fromEntries(fields);
     }catch{fail("body",400)}
   }
   const key=edit?url.searchParams.get("id")||"":url.pathname.split("/")[2]||"";
   const language=langs.includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"fr";
   const snapshot=await current(),docs=snapshot?.value.docs||{};
   if(edit&&!key&&url.searchParams.has("source")){
     const id=url.searchParams.get("source");
     if(isPost){
       if(input.csrf!==csrf||input.action!=="import")fail("csrf",403);
       await importDraft(id,input.hash);
       return go("/studio?id="+id);
     }
     const src=await source.read(id,language);
     if(url.searchParams.has("render"))return richPage(src);
     if(language!=="fr")no();
     return html('<a href="?source='+id+'&amp;render=1">Aperçu privé</a><h2>'+esc(src.edition.title)+"</h2>"+form('<input type="hidden" name="hash" value="'+src.hash+'">'+button("import","Copier en brouillon privé")));
   }
   if(edit&&!key&&!isPost&&url.searchParams.has("library")){
     const rows=await source.list();
     return html(rows.map(x=>'<p><a href="/studio?source='+x.id+'">'+x.section+' · '+x.id+'</a></p>').join(""));
   }
   if(key&&(!uuid.test(key)||!docs[key]))no();
   const d=edit?docs[key]:live(docs[key]);
   if(edit&&!isPost&&key&&url.searchParams.has("render")&&url.searchParams.has("revision")&&url.searchParams.get("revision")!==String(d.revision))fail("conflict",409);
   if(!edit&&key&&!d?.visible)no();
   const readerTest=edit&&url.searchParams.get("readerTest")==="1";
   const interactions=(readerTest?"studio-reactions-reader-":"studio-reactions-")+key;
   const list=key?await store.read(interactions):null;
   const state=list?.value||{likes:[],comments:[]};
   if(edit&&isPost){
     if(input.csrf!==csrf)fail("csrf",403);
     if(input.action==="moderate"){
       const comment=state.comments.find(c=>c.id===input.comment);
       if(!comment||!["approved","rejected"].includes(input.decision)||input.version!==list.etag)fail("conflict",409);
       comment.state=input.decision;
       await store.write(interactions,state,list.etag);
       return go("/studio?id="+key+(readerTest?"&readerTest=1":""));
     }
     const personal=domainEnabled&&url.searchParams.get("domain")==="1"&&url.searchParams.get("revision")===input.revision;
     const split=req.headers.get("x-release")==="2";
     if(input.action==="stageCard"){
       if(!split||!personal||!cardsEnabled||!d?.rich||!approved(d)||missing(d).length||String(d.revision)!==input.revision||!langs.includes(input.locale))fail("card_conflict",409);
       let file=input.image;
       if(input.jpeg!==undefined){
         if(file||typeof input.jpeg!=="string"||input.jpeg.length>520000)fail("jpeg_transport_size",400);
         const bytes=Buffer.from(input.jpeg,"base64");
         if(bytes.toString("base64")!==input.jpeg)fail("jpeg_transport_encoding",400);
         file=new Blob([bytes],{type:"image/jpeg"});
       }
       const image=await validateCard(file);
       const ref=await stage("card",image);
       await store.write("studio-ticket-"+ref.slice(12),{id:key,revision:d.revision,lang:input.locale,session:sha256(sessionKey),expires:Date.now()+900000},null);
       return Response.json({ok:true,ref},{headers:head});
     }
     if(split&&(!personal||input.action!=="release"||!input.ref_fr))fail("request_invalid",400);
     const result=await change({...input,id:key,revision:Number(input.revision),lang:language},null,undefined,null,null,personal);
     if(split){
       const saved=(await current())?.value.docs[key];
       if(!saved?.published?.domain||saved.published.revision!==result.revision)fail("readback_failed",409);
       return Response.json({ok:true,revision:result.revision,paths:saved.domainPaths},{headers:head});
     }
     return go("/studio?id="+result.id+"&lang="+language);
   }
   if(!key&&!edit){
     if(isPost)no();
     if((await current())?.etag!==snapshot?.etag)no();
     return html("<p>Publications de test approuvées</p>"+(snapshot?.value.index||[]).map(x=>'<p><a href="/preview/'+x.id+'">'+esc(x.titles.fr)+'</a></p>').join(""));
   }
   if(edit&&cardsEnabled&&url.searchParams.has("cards")){
     const chapter=!d?.rich&&key===chapterId&&d?.source?.section==="notes"&&!!d.cover;
     if((!chapter&&(!d?.rich||(d.source&&url.searchParams.get("domain")!=="1")))||missing(d).length||!uuid.test(key))no();
     if(url.searchParams.has("revision")&&url.searchParams.get("revision")!==String(d.revision))fail("conflict",409);
     const subtitles={};
     if(chapter)for(const l of langs){const original=await source.draft(key,l);if(!original.templateOnly)subtitles[l]=original.edition.subtitle}
     return studioCards({...d,cover:d.cover||await originalCover(key,d)},key,csrf,store,html,esc,chapter,subtitles,domainEnabled&&url.searchParams.get("domain")==="1"&&url.searchParams.has("revision"));
   }
   const v=d?.versions[language];
   const page=!edit&&v&&d.pages?.[language];
   if(page&&page.source!==v.ref)no();
   const entry=v?(await store.read(page?page.ref:v.ref)).value:null;
   if(edit&&!isPost&&url.searchParams.has("render")&&d?.rich){
     if(!entry||(await current())?.etag!==snapshot.etag)no();
     return richPage({id:key,lang:language,entry},null,d.cover);
   }
   if(edit&&!isPost&&url.searchParams.has("render")){
     if(!d?.source||!entry)no();
     const src=await (source.draft||source.read)(key,language);
     if(src.revision!==d.source.revision||(await current())?.etag!==snapshot.etag)no();
     return richPage(src,{...entry,cover:!!d.cover},d.cover);
   }
   if(!edit&&!entry)no();
   if(d&&url.searchParams.has("cover")&&!isPost){
     if(!d.cover&&edit&&d.source&&d.rich){
       const link=await originalCover(key,d);
       if(!link)no();
       const photo=await fetch(link,{redirect:"manual"});
       const mime=photo.headers.get("content-type")?.split(";")[0];
       if(!photo.ok||!["image/jpeg","image/png","image/webp","image/avif"].includes(mime))fail("source_cover_unavailable",409);
       return new Response(photo.body,{headers:{...head,"content-type":mime}});
     }
     if(!d.cover)no();
     const image=(await store.read(d.cover)).value;
     if((await current())?.etag!==snapshot.etag)no();
     return new Response(Buffer.from(image.data,"base64"),{headers:{...head,"content-type":image.mime,"content-security-policy":"sandbox; default-src 'none'"}});
   }
   const links=langs.filter(l=>edit||d.versions[l]).map(l=>'<a href="?id='+key+'&lang='+l+'">'+l.toUpperCase()+'</a>').join(" · ");
   const image=d?.cover?'<p><img width="260" alt="Couverture" src="?id='+key+'&lang='+language+'&cover=1"></p>':"";
   const output=(body,h={})=>html(body,{"content-security-policy":head["content-security-policy"]+"; img-src 'self' https://media.patrickroziel.com https://patrickroziel.com/api/editorial/assets/; media-src https://media.patrickroziel.com https://patrickroziel.com/api/editorial/assets/","referrer-policy":edit?"strict-origin":"no-referrer",...h});
   if(edit){
     const menu=dashboard(docs,esc);
     const rev='<input type="hidden" name="revision" value="'+(d?.revision||0)+'">';
     const chapterActions=!d?.rich&&key===chapterId&&d?.source&&cardsEnabled?
       ((d.cover&&!missing(d).length?'<a href="?id='+key+'&amp;cards=1&amp;revision='+d.revision+'">Préparer les quatre cartes du chapitre en privé</a>':"")+
        (d.candidate?form(rev+button("unstageChapter","Retirer la candidature privée")):"")):"";
     const domainAction=domainEnabled&&cardsEnabled&&d?.rich&&approved(d)&&!missing(d).length?'<p><a href="?id='+key+'&amp;cards=1&amp;domain=1&amp;revision='+d.revision+'">Préparer la publication sur patrickroziel.com</a></p>':"";
     const actions=domainAction+chapterActions+((d?.source||d?.rich)&&entry?'<a href="?id='+key+'&amp;lang='+language+'&amp;render=1">Aperçu privé de la copie</a>':"")+(live(d)?'<p><a href="/preview/'+key+'">Aperçu de la version publiée</a> · révision '+live(d).revision+' · version de travail '+d.revision+'</p>'+form(rev+button("withdraw",live(d).domain?"Retirer de patrickroziel.com":"Retirer la publication de test"))+(live(d).cover?form(rev+button("revokeCover","Révoquer la couverture publiée")):""):"")+
       form(rev+'<p><input required name="title" maxlength="200" placeholder="Titre" value="'+esc(entry?.title||"")+'"></p><textarea required name="body" rows="16" maxlength="150000">'+esc(entry?.body||"")+'</textarea>'+button("save","Enregistrer le brouillon"))+
       (d?form(rev+'<input required type="file" name="file" accept="image/png,image/jpeg">'+button("cover","Enregistrer la couverture"))+(d.previous?form(rev+button("restore","Restaurer la révision précédente en brouillon")):"")+(d.versions.fr&&!approved(d)&&language==="fr"?form(rev+button("approveFr","Valider personnellement la version française enregistrée avant traduction")):"")+(approved(d)&&missing(d).length?"<p>Traductions intégrales attendues après validation française — "+missing(d).join(", ")+"</p>":"")+(!live(d)?.domain&&!d.source&&!missing(d).length?cardsEnabled&&d.rich?'<a href="?id='+key+'&amp;cards=1">Préparer les cartes et publier en test</a>':form(rev+button("publish","Publier les éditions de test et la couverture sur Cloudflare")):""):"");
     return output('<p>La publication sur patrickroziel.com demande une confirmation distincte. Pas de données confidentielles. Utilisez des images sans métadonnées privées, la couverture est diffusée telle quelle.</p><a href="/studio">Nouveau brouillon</a>'+menu+links+image+actions+state.comments.map(c=>'<p>'+esc((c.name?c.name+" — ":"")+c.text)+' ('+c.state+')</p>'+form('<input type="hidden" name="action" value="moderate"><input type="hidden" name="version" value="'+esc(list.etag)+'"><input type="hidden" name="comment" value="'+c.id+'"><button name="decision" value="approved">Approuver</button><button name="decision" value="rejected">Refuser</button>')).join(""));
   }
   const visitor=(/^[\w-]{43}$/.test(read("visitor"))?read("visitor"):opaque());
   const hash=sha256(key+":"+visitor);
   const liked=state.likes.includes(hash);
   if(isPost){
     if(!read("visitor")||input.token!==hash||Number(input.revision)!==d.revision)fail("conflict",409);
     if(input.action==="like"||input.action==="unlike"){
       const set=new Set(state.likes);if(input.action==="like")set.add(hash);else set.delete(hash);
       if(set.size>500)fail("limit",429);
       state.likes=[...set];
     }else if(input.action==="comment"){
       if(state.comments.length>=100||state.comments.filter(c=>c.author===hash&&c.time>Date.now()-3600000).length>=5)fail("limit",429);
       state.comments.push({id:crypto.randomUUID(),author:hash,text:text(input.body,800),state:"pending",time:Date.now()});
     }else fail();
     if((await current())?.etag!==snapshot.etag)no();
     await store.write(interactions,state,list?.etag??null);
     return go(url.pathname+"?lang="+language);
   }
   if((await current())?.etag!==snapshot.etag)no();
   const hidden='<input type="hidden" name="token" value="'+hash+'"><input type="hidden" name="revision" value="'+d.revision+'">';
   const rendered=page?entry:{title:esc(entry.title),body:esc(entry.body).replaceAll("\n","<br>")};
   const content=page?.rich?image+rendered.html+(rendered.author?"<p>"+rendered.author+"</p>":""):'<h2>'+rendered.title+'</h2>'+image+'<p>'+rendered.body+'</p>';
   return output(links+content+'<form method="post">'+hidden+button(liked?"unlike":"like",(liked?"Retirer mon J’aime":"J’aime")+" · "+state.likes.length)+'</form>'+state.comments.filter(c=>c.state==="approved").map(c=>'<p>'+esc(c.text)+'</p>').join("")+'<form method="post">'+hidden+'<textarea required name="body" maxlength="800"></textarea>'+button("comment","Envoyer pour modération")+'</form>',cookie("visitor",visitor,86400));
 }
 return {call,route,v2};
}


