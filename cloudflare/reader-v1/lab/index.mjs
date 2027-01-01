import routes from './routes.json';
import {readerActions} from './reader-actions.mjs';
const ids=['a4c26d00-73ba-4a63-8cfe-202612120109','9fecf3cd-11e1-40d7-9a37-1405def250ba','92e54d6a-048a-4b40-ae7d-f9213b012a23','a6e3d208-8f76-4cd7-9661-37dcdf85fd15','e5d4da26-515b-4ed5-9738-49501489c288','c04003e8-bbe1-414d-954c-1ffe9d857c54'];
const titles=['Servant · Référence','Scandal · Lecteur corrigé','Notes · L’hypertrophie du moi','Livre · Chapitre 6','Notes · Ariana Grande','Notes · Qui est le robot maintenant ?'];
const headers={'x-robots-tag':'noindex, nofollow, noarchive','cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; connect-src 'self'; img-src 'self' data: https://i.ytimg.com https://images.unsplash.com https://wherever-i-look.com; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"};
const index='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lecteur · Préproduction</title><style>body{background:#071726;color:white;font:17px/1.5 system-ui;margin:6vh auto;padding:0 6vw;max-width:680px}h1{line-height:1.15}p{color:#c4d6eb}section{border-top:1px solid #40607e;padding:1rem 0}a{display:inline-block;padding:10px 18px;margin:6px 7px 4px 0;border-radius:20px;background:#a5f4fa;color:#071726;text-decoration:none}strong{display:block}</style><p>PATRICK ROZIEL · PRÉPRODUCTION</p><h1>Vérifier le lecteur</h1><p>Choisissez une édition puis utilisez le retour du navigateur pour retrouver cette liste. Seuls ces six textes sont inclus. Les réactions sont des essais isolés. Utilisez des données fictives.</p>'+titles.map((t,i)=>'<section><strong>'+t+'</strong>'+['fr','en','pl','es'].map(l=>Object.keys(routes).find(u=>routes[u]===i+l)).filter(Boolean).map(u=>'<a href="'+u+'">'+routes[u].slice(1).toUpperCase()+'</a>').join('')+'</section>').join('');
async function react(req,env,u){
 if(req.method==='POST'&&(req.headers.get('origin')!==u.origin||Number(req.headers.get('content-length')||99999)>5000))return new Response(null,{status:403});
 const h=new Headers(req.headers);
 h.set('x-reader-visitor',req.headers.get('cookie')?.match(/__Host-reader=([\w-]{43})/)?.[1]||'');
 const path=u.pathname.replace('/api/notes/','/reader-test/');
 const store={
 async read(k){
 if(k==='studio-active')return {etag:'fixed',value:{docs:Object.fromEntries(ids.map(id=>[id,{published:{domain:true}}]))}};
 const r=await env.LAB.get('social/'+k);
 return r?{etag:r.etag,value:await r.json()}:null;
 },
 async write(k,value,etag){
 const r=await env.LAB.put('social/'+k,JSON.stringify(value),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'}});
 if(!r)throw Error('conflict');
 }};
 return readerActions(new Request('https://publication.internal'+path+u.search,{method:req.method,headers:h,body:req.method==='POST'?req.body:null}),store);
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname.startsWith('/api/notes/'))return react(req,env,u);
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405});
 if(req.headers.get('rsc')==='1')return new Response(null,{status:204,headers});
 const file=routes[u.pathname+u.search]||routes[u.pathname];
 if(!file)return new Response(index,{status:u.pathname==='/'?200:404,headers:{...headers,'content-type':'text/html;charset=UTF-8'}});
 const obj=await env.LAB.get('v1/'+file);
 if(!obj)return new Response(null,{status:503});
 const h=new Headers(headers);obj.writeHttpMetadata(h);
 if(file.length!==3)h.set('cache-control','public,max-age=3600');
 return new Response(req.method==='HEAD'?null:obj.body,{headers:h});
}};
