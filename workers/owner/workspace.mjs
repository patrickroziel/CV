import {opaque,sha256} from "./crypto.mjs";
import {Buffer} from "node:buffer";
import {EditorialError} from "./config.mjs";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const langs=["fr","en","pl","es"];
const fail=(code="invalid",status=400)=>{throw new EditorialError(code,code,status)};
const text=(s,n)=>{if(typeof s!=="string"||!s.trim()||s.length>n)fail();return s};
const no=()=>fail("missing",404);
const schema=(name,description,properties={},required=[],write=false)=>({name,description,inputSchema:{type:"object",properties,required,additionalProperties:false},annotations:{readOnlyHint:!write,destructiveHint:false,openWorldHint:false},securitySchemes:[{type:"oauth2",scopes:write?["editorial:read","sandbox:draft"]:["editorial:read"]}]});
const id={type:"string",format:"uuid"},lang={type:"string",enum:langs};
export const tools=[
 schema("editorial_identity","Vérifier le compte propriétaire du bac Cloudflare."),
 schema("sandbox_list","Lister les essais isolés et leurs révisions."),
 schema("sandbox_get","Lire une édition de test.",{id,lang},["id","lang"]),
 schema("sandbox_cover","Préparer une couverture PNG/JPEG de test en base64, sans métadonnées privées, jusqu’à 450 000 octets. Publication réservée au propriétaire.",{id,revision:{type:"integer",minimum:1},data:{type:"string",maxLength:600000}},["id","revision","data"],true),
 schema("sandbox_save","Créer ou corriger un brouillon Cloudflare en texte simple. Pour créer, omettre id et utiliser revision 0. Français en premier. Attendre la validation personnelle de cette version dans le studio avant toute traduction intégrale EN, PL et ES. Une édition par appel. La publication nécessite une action dans le back-office.",{id,lang,revision:{type:"integer",minimum:0},title:{type:"string",maxLength:200},body:{type:"string",maxLength:150000}},["lang","revision","title","body"],true)
];
export function workspace({store,esc,html,go,head,base,admin,sessionKey,read,cookie}){
 // Legacy visible documents have no separate snapshot until the next mutation.
 const snapshotOf=d=>({revision:d.revision,versions:d.versions,pages:d.pages,cover:d.cover,visible:true});
 const live=d=>d?.published??(d?.visible?snapshotOf(d):null);
 const approved=d=>!!d?.versions.fr && d.approvedFr===d.versions.fr.ref;
 const missing=d=>langs.slice(1).filter(l=>!approved(d)||d.versions[l]?.sourceFr!==d.approvedFr);
 const status=d=>({frenchApproved:approved(d),translationsRequired:missing(d)});
 const current=()=>store.read("studio-active");
 const fresh=async()=>{const r=await current();return {docs:r?.value.docs||{},etag:r?.etag||null}};
 async function stage(name,value){const k="studio-"+name+"-"+opaque();await store.write(k,value,null);return k}
 async function change(input){
   const {docs,etag}=await fresh();
   const action=input.action,create=!input.id&&input.revision===0&&action==="save";
   const key=create?crypto.randomUUID():input.id;
   if(typeof key!=="string"||!uuid.test(key)||(!create&&!docs[key]))no();
   if(create&&Object.keys(docs).length>=50)fail("limit");
   const old=docs[key]||{revision:0,versions:{},visible:false};
   if(old.revision!==input.revision)fail("conflict",409);
   const doc={...old,versions:{...old.versions},revision:old.revision+1};
   doc.published=live(old);
   if(action==="withdraw"){doc.visible=false;doc.published=null}
   else if(action==="revokeCover"&&doc.published?.cover){
     const ref=doc.published.cover;
     doc.revoked=[...new Set([...(old.revoked||[]),ref])];
     if(doc.cover===ref)doc.cover=null;
     doc.published={...doc.published,cover:null,revision:doc.revision};
   }
   else if(action==="approveFr"&&input.lang==="fr"&&old.versions.fr)doc.approvedFr=old.versions.fr.ref;
   else if(action==="publish"){
     if(!approved(old)||missing(old).length)fail("translations_required",409);
   }

   else if(action==="save"&&langs.includes(input.lang)){
      if(input.lang!=="fr"&&!approved(old))fail("approval_required",409);
      const title=text(input.title,200),body=text(input.body,150000);
      // Only compare the current working edition. Never reuse a withdrawn snapshot.
      const prior=old.versions[input.lang];
      if(prior?.title===title&&(input.lang==="fr"||prior.sourceFr===old.approvedFr)){
        const previous=(await store.read(prior.ref))?.value;
        if(previous?.title===title&&previous.body===body){
          if((await current())?.etag!==etag)fail("conflict",409);
          return {...status(doc),id:key,revision:old.revision,visible:!!live(old),publishedRevision:live(old)?.revision??null};
        }
      }
      const ref=await stage("edition",{title,body});
      doc.versions[input.lang]={title,ref};
      if(input.lang==="fr")delete doc.approvedFr;
      else doc.versions[input.lang].sourceFr=old.approvedFr;
   }else if(action==="restore"&&old.previous){
      const backup=(await store.read(old.previous))?.value;
      if(!backup)no();
      doc.versions=backup.versions;delete doc.approvedFr;doc.cover=doc.revoked?.includes(backup.cover)?null:backup.cover;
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
     const pages={};
     for(const [language,version] of Object.entries(doc.versions)){
       const prior=old.pages?.[language];
       if(prior?.source===version.ref){pages[language]=prior;continue}
       const {title,body}=(await store.read(version.ref)).value;
       const fragment={title:esc(title),body:esc(body).replaceAll("\n","<br>")};
       pages[language]={source:version.ref,ref:await stage("page",fragment)};
     }
     doc.pages=pages;
     if(doc.cover&&doc.revoked?.includes(doc.cover))fail("revoked",409);
     doc.published=snapshotOf(doc);
   }
   if(old.revision)doc.previous=await stage("revision",old);
   // Older readers must never expose an unapproved working version.
   doc.visible=action==="publish";
   docs[key]=doc;
   const index=Object.entries(docs).map(([id,d])=>[id,live(d)]).filter(([,d])=>d).map(([id,d])=>({id,revision:d.revision,titles:Object.fromEntries(Object.entries(d.versions).map(([k,v])=>[k,v.title])),cover:!!d.cover}));
   await store.write("studio-active",{docs,index},etag);
   return {...status(doc),id:key,revision:doc.revision,visible:!!live(doc),publishedRevision:live(doc)?.revision??null};
 }
 async function call(name,args,scopes){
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
     if(!v)no();
     return {id:args.id,revision:d.revision,visible:!!live(d),publishedRevision:live(d)?.revision??null,...status(d),hasDraftCover:!!d.cover,edition:(await store.read(v.ref)).value};
   }
   no();
 }
 const csrf=sha256("studio:"+sessionKey);
 const form=items=>'<form method="post" enctype="multipart/form-data"><input type="hidden" name="csrf" value="'+csrf+'">'+items+'</form>';
 const button=(action,label)=>'<button name="action" value="'+action+'">'+label+'</button>';
 async function route(req,url){
   const edit=url.pathname==="/studio";
   const isPost=req.method==="POST";
   if(edit&&!await admin())return isPost?no():go("/login");
   if(isPost&&(req.headers.get("origin")!==base||Number(req.headers.get("content-length")||Infinity)>(edit?1700000:5000)))fail("origin",403);
   const input=isPost?Object.fromEntries(await req.formData()):{};
   const key=edit?url.searchParams.get("id")||"":url.pathname.split("/")[2]||"";
   const language=langs.includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"fr";
   const snapshot=await current(),docs=snapshot?.value.docs||{};
   if(key&&(!uuid.test(key)||!docs[key]))no();
   const d=edit?docs[key]:live(docs[key]);
   if(!edit&&key&&!d?.visible)no();
   const interactions="studio-reactions-"+key;
   const list=key?await store.read(interactions):null;
   const state=list?.value||{likes:[],comments:[]};
   if(edit&&isPost){
     if(input.csrf!==csrf)fail("csrf",403);
     if(input.action==="moderate"){
       const comment=state.comments.find(c=>c.id===input.comment);
       if(!comment||!["approved","rejected"].includes(input.decision)||input.version!==list.etag)fail("conflict",409);
       comment.state=input.decision;
       await store.write(interactions,state,list.etag);
       return go("/studio?id="+key);
     }
     const result=await change({...input,id:key,revision:Number(input.revision),lang:language});
     return go("/studio?id="+result.id+"&lang="+language);
   }
   if(!key&&!edit){
     if(isPost)no();
     if((await current())?.etag!==snapshot?.etag)no();
     return html("<p>Publications de test approuvées</p>"+(snapshot?.value.index||[]).map(x=>'<p><a href="/preview/'+x.id+'">'+esc(x.titles.fr)+'</a></p>').join(""));
   }
   const v=d?.versions[language];
   const page=!edit&&v&&d.pages?.[language];
   if(page&&page.source!==v.ref)no();
   const entry=v?(await store.read(page?page.ref:v.ref)).value:null;
   if(!edit&&!entry)no();
   if(d&&url.searchParams.has("cover")&&!isPost){
     if(!d.cover)no();
     const image=(await store.read(d.cover)).value;
     if((await current())?.etag!==snapshot.etag)no();
     return new Response(Buffer.from(image.data,"base64"),{headers:{...head,"content-type":image.mime,"content-security-policy":"sandbox; default-src 'none'"}});
   }
   const links=langs.filter(l=>edit||d.versions[l]).map(l=>'<a href="?id='+key+'&lang='+l+'">'+l.toUpperCase()+'</a>').join(" · ");
   const image=d?.cover?'<p><img width="260" alt="Couverture" src="?id='+key+'&lang='+language+'&cover=1"></p>':"";
   const output=(body,h={})=>html(body,{"content-security-policy":head["content-security-policy"]+"; img-src 'self'",...h});
   if(edit){
     const menu=Object.entries(docs).map(([id,row])=>'<p><a href="?id='+id+'">'+esc(row.versions.fr?.title||Object.values(row.versions)[0]?.title||id)+'</a></p>').join("");
     const rev='<input type="hidden" name="revision" value="'+(d?.revision||0)+'">';
     const actions=(live(d)?'<p><a href="/preview/'+key+'">Page de test publiée</a> · révision '+live(d).revision+' · version de travail '+d.revision+'</p>'+form(rev+button("withdraw","Retirer la publication de test"))+(live(d).cover?form(rev+button("revokeCover","Révoquer la couverture publiée de cet essai")):""):"")+
       form(rev+'<p><input required name="title" maxlength="200" placeholder="Titre" value="'+esc(entry?.title||"")+'"></p><textarea required name="body" rows="16" maxlength="150000">'+esc(entry?.body||"")+'</textarea>'+button("save","Enregistrer le brouillon"))+
       (d?form(rev+'<input required type="file" name="file" accept="image/png,image/jpeg">'+button("cover","Enregistrer la couverture"))+(d.previous?form(rev+button("restore","Restaurer la révision précédente en brouillon")):"")+(d.versions.fr&&!approved(d)&&language==="fr"?form(rev+button("approveFr","Valider personnellement la version française enregistrée avant traduction")):"")+(approved(d)&&missing(d).length?"<p>Traductions intégrales attendues après validation française — "+missing(d).join(", ")+"</p>":"")+(!missing(d).length?form(rev+button("publish","Publier les éditions de test et la couverture sur Cloudflare")):""):"");
     return output('<p>Tests uniquement. Texte simple. Pas de données confidentielles. Utilisez des images sans métadonnées privées, la couverture est diffusée telle quelle.</p><a href="/studio">Nouvel essai</a>'+menu+links+image+actions+state.comments.map(c=>'<p>'+esc(c.text)+' ('+c.state+')</p>'+form('<input type="hidden" name="action" value="moderate"><input type="hidden" name="version" value="'+esc(list.etag)+'"><input type="hidden" name="comment" value="'+c.id+'"><button name="decision" value="approved">Approuver</button><button name="decision" value="rejected">Refuser</button>')).join(""));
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
   return output(links+'<h2>'+rendered.title+'</h2>'+image+'<p>'+rendered.body+'</p><form method="post">'+hidden+button(liked?"unlike":"like",(liked?"Retirer mon J’aime":"J’aime")+" · "+state.likes.length)+'</form>'+state.comments.filter(c=>c.state==="approved").map(c=>'<p>'+esc(c.text)+'</p>').join("")+'<form method="post">'+hidden+'<textarea required name="body" maxlength="800"></textarea>'+button("comment","Envoyer pour modération")+'</form>',cookie("visitor",visitor,86400));
 }
 return {call,route};
}
