import {sha256} from "./crypto.mjs";
const prefix="patrick-roziel/sandbox/guard-fixtures-v1/";
export async function guard(req,{admin,base,sessionKey,html,go,esc,bucket}){
 const deny=()=>new Response(null,{status:403,headers:{"cache-control":"private, no-store"}});
 if(!bucket||!await admin())return deny();
 const manifest=await bucket.get(prefix+"active");
 if(!manifest)return deny();
 const {entries}=await manifest.json();
 const valid=Object.entries(entries).filter(([path,x])=>path.startsWith("/api/editorial/assets/")&&/^[a-f0-9]{64}$/.test(x.id));
 const csrf=sha256("guard:"+sessionKey+":"+manifest.etag);
 if(req.method==="POST"){
   if(req.headers.get("origin")!==base||Number(req.headers.get("content-length")||Infinity)>2048)return deny();
   const form=await req.formData(),id=form.get("id");
   if(form.get("csrf")!==csrf||form.get("confirm")!=="yes"||!valid.some(([,x])=>x.id===id))return deny();
   const latest=await bucket.head(prefix+"active");
   if(latest?.etag!==manifest.etag)return deny();
   await bucket.put(prefix+"revoked/"+id,JSON.stringify({blocked:true,at:Date.now()}),{onlyIf:{etagDoesNotMatch:"*"}});
   if(!await bucket.head(prefix+"revoked/"+id))return deny();
   return go("/guard");
 }
 const list=await bucket.list({prefix:prefix+"revoked/"});
 if(list.truncated)return deny();
 const blocked=new Set(list.objects.map(x=>x.key.slice(-64)));
 return html('<a href="/studio">Retour</a><p>Coffre de test uniquement. Le blocage est définitif pour cette copie chiffrée. Aucun original ne sera supprimé.</p>'+valid.map(([path,{id}])=>'<p>'+esc(path)+'</p>'+(blocked.has(id)?"Bloqué":'<form method="post"><input type="hidden" name="csrf" value="'+csrf+'"><input type="hidden" name="id" value="'+id+'"><label><input type="checkbox" required name="confirm" value="yes">Confirmer le blocage de cette copie</label><button>Bloquer</button></form>')).join(""));
}
