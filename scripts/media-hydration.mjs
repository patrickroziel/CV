// Same protected asset identity, same vault guard, independent of Vercel.
export const MEDIA_ORIGIN = "https://patrickroziel.com";
export const SNAPSHOT_ORIGIN = "https://patrickroziel-dynamic-sandbox.patrickroziel.workers.dev";
const allowedOrigins = new Set([MEDIA_ORIGIN,"https://www.patrickroziel.com",SNAPSHOT_ORIGIN,
 "https://patrickroziel-continuity.patrickroziel.workers.dev",
 "https://patrickroziel-safari-lab.patrickroziel.workers.dev",
 "https://patrickroziel-media-hydration-lab.patrickroziel.workers.dev"]);
const ASSET = /(?<![A-Za-z0-9_./:%-])(?:\/sandbox-media00000000000|https:\/\/(?:patrickroziel\.com|www\.patrickroziel\.com|patrickroziel-dynamic-sandbox\.patrickroziel\.workers\.dev|patrickroziel-continuity\.patrickroziel\.workers\.dev|patrickroziel-media-hydration-lab\.patrickroziel\.workers\.dev))\/api\/editorial\/assets\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/([\w.-]{1,160})(?=[?&#"'\\\s<>]|$)/g;
export function restoreMediaUrls(html, origin=MEDIA_ORIGIN) {
 if(!allowedOrigins.has(origin))throw Error("Unapproved media origin");
 return html.replace(ASSET, (whole,id,file)=>file==="."||file===".."?whole:origin+"/api/editorial/assets/"+id+"/"+file);
}
export async function restoreMediaResponse(response, origin=MEDIA_ORIGIN) {
 if(response.status!==200||!/^text\/html\b/i.test(response.headers.get("content-type")||""))return response;
 const html=await response.text();
 const normalized=restoreMediaUrls(html,origin);
 const headers=new Headers(response.headers);
 // The body has been decoded. Never retain stale entity metadata.
 for(const key of ["content-length","content-encoding","etag","last-modified"])headers.delete(key);
 return new Response(normalized,{status:response.status,headers});
}
