const prefix="patrick-roziel/sandbox/projection-v2/";
const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export default {
  async fetch(request,env) {
    const pathname=new URL(request.url).pathname.replace(/^\/sandbox-media00000000000(?=\/api\/editorial\/assets\/)/,"");
    const error=status=>new Response(null,{status,headers});
    if(!["GET","HEAD"].includes(request.method))return error(405);
    const vault="https://patrickroziel-media-sandbox.patrickroziel.workers.dev";
    if(env.MEDIA_STAGE==="vault" && /^\/api\/editorial\/assets\/[a-f0-9-]{36}\/[\w.-]{1,160}$/.test(pathname)){
      return new Response(null,{status:307,headers:{Location:vault+pathname,"Cache-Control":"private, no-store"}});
    }
    const requested=new URL(request.url);
    if(requested.searchParams.get("lang")==="es"&&/^\/(notes|scope)(\/[a-zA-Z0-9_-]+)?$/.test(pathname)){
      requested.pathname="/_edition/es"+pathname;
      requested.search="";
      const edition=await env.ASSETS.fetch(new Request(requested,request));
      if(edition.status===200)return new Response(edition.body,{headers:new Headers([...edition.headers,["content-language","es"]])});
    }
    const light=pathname.match(/^(\/(?:fr\/)?lights)\/.+$/);
    if(light && env.ASSETS) {
      const feed=new URL(request.url);
      feed.pathname=light[1];
      return env.ASSETS.fetch(new Request(feed,request));
    }
    if(!pathname.startsWith("/api/"))return env.ASSETS?env.ASSETS.fetch(request):error(404);
    if(pathname==="/api/media/photo" || pathname==="/_next/image"){
      const q=new URL(request.url).searchParams;
      const src=q.get("src")||q.get("url")||"";
      if(src.startsWith("https://media.patrickroziel.com/patrick-roziel/") && !src.includes(".."))return Response.redirect(src,302);
      return error(404);
    }
    const key=pathname.slice("/api/modules/".length);
    if(pathname!=="/api/modules/"+key || !/^lights\/(fr|en|pl|es)\/(index|0|[1-9]\d{0,3})$/.test(key))return error(404);
    try {
      const current=await env.SHADOW.get(prefix+"lights-current");
      if(!current)return error(503);
      const {entries,revision}=await current.json();
      const hash=entries[key];
      if(!hash || !/^[a-f0-9]{64}$/.test(hash))return error(404);
      const item=await env.SHADOW.get(prefix+hash);
      if(!item)return error(503);
      if(env.MEDIA_STAGE==="vault"){
        const body=(await item.text()).replaceAll("https://patrickroziel.com/api/editorial/assets/",vault+"/api/editorial/assets/");
        return new Response(request.method==="HEAD"?null:body,{headers:{...headers,"X-Shadow-Revision":String(revision)}});
      }
      return new Response(request.method==="HEAD"?null:item.body,{headers:{...headers,"X-Shadow-Revision":String(revision),"Content-Length":String(item.size)}});
    } catch {return error(503)}
  }
};