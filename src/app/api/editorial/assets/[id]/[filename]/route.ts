import { isBackofficeAdmin } from "@/lib/server/backoffice-auth";
import { editorialService, editorialOAuth } from "@/lib/server/editorial/adapter";
import { readPrivateAsset, readPrivateAssetBytes } from "@/lib/server/editorial/private-assets";
import { assetResponse } from "@/lib/server/editorial/asset-response";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
type Context={params:Promise<{id:string;filename:string}>};
async function serve(request:Request,{params}:Context){
  return assetResponse(request,await params,{
    readAsset:readPrivateAsset,readBytes:readPrivateAssetBytes,readPortfolio:async()=>(await editorialService.current()).value.data,
    isOwner:async()=>{
      try{if(await isBackofficeAdmin())return true;}catch{/* No owner session. */}
      const bearer=request.headers.get("authorization");
      if(bearer?.startsWith("Bearer "))try{const p=await editorialOAuth.authenticate(bearer.slice(7));return p.scopes.includes("editorial:media")||p.scopes.includes("editorial:read");}catch{/* No owner authorization. */}
      return false;
    },
  });
}
export const GET=serve;
export const HEAD=serve;
