// Keep the historical vault guard and canonical HTTPS URLs intact across hydration.
// Only rewrite exact legacy asset paths; never grant access to new assets.
export const MEDIA_ORIGIN = "https://patrickroziel.com";
const LEGACY = /(?<![A-Za-z0-9_./:%-])\/sandbox-media00000000000\/api\/editorial\/assets\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/([\w.-]{1,160})(?=[?&#"'\\\s<>]|$)/g;
export function restoreMediaUrls(html) {
 return html.replace(LEGACY, (_,id,file)=>MEDIA_ORIGIN+"/api/editorial/assets/"+id+"/"+file);
}
export async function restoreMediaResponse(response) {
 if(response.status!==200||!/^text\/html\b/i.test(response.headers.get("content-type")||""))return response;
 const html=await response.text();
 const normalized=restoreMediaUrls(html);
 const headers=new Headers(response.headers);
 for(const key of ["content-length","content-encoding","etag","last-modified"])headers.delete(key);
 return new Response(normalized,{status:response.status,headers});
}
