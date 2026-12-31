// Temporary bridge for the frozen Next build only. Remove on rebuild with CoverMotion.tsx.
export const chunkPath="/_next/static/chunks/28sfe8iag03aq.js";
export async function recover(r){
 if(r.status!==200||!/(java|ecma)script/i.test(r.headers.get("content-type")||""))return r;
 const raw=await r.clone().arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),b=>b.toString(16).padStart(2,"0")).join("");
 if(digest!=="8de92dcc0146af908ebcf7591d4c8d85ef844f2e6fdf8c2c0bd6dafd69018507")return r;
 let code=new TextDecoder().decode(raw);
 for(const [from,to] of [
   ["let r=!1,n=()=>{v.current?.release()","let blocked=!1,r=!1,n=()=>{v.current?.release()"],
   ["i=async()=>{if(!r&&(\"edit\"===f","i=async()=>{if(!blocked&&!r&&(\"edit\"===f"],
   ['catch{r||(n(),A("blocked"))}','catch{r||(blocked=!0,n(),A("blocked"))}'],
   ["x.current=()=>{i()},document.addEventListener","x.current=()=>{blocked=!1;i()},document.addEventListener"]
 ]){
   if(code.split(from).length!==2)return r;
   code=code.replace(from,to);
 }
 const h=new Headers(r.headers);
 for(const k of ["content-length","content-encoding","etag","last-modified"])h.delete(k);
 h.set("cache-control","private, no-store");
 h.set("x-cover-recovery","1");
 return new Response(code,{headers:h});
}
