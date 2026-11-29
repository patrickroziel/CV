import { publicPortfolio } from "@/lib/server/portfolio-db";
import type { PortfolioData } from "@/lib/types";
import { privateHeaders } from "./http";
import { assetPath, type PrivateAsset } from "./private-assets";

export type AssetAccess={readAsset:(id:string)=>Promise<PrivateAsset|null>;readPortfolio:()=>Promise<PortfolioData>;isOwner:()=>Promise<boolean>;readBytes:(asset:PrivateAsset)=>Promise<Uint8Array>};
export async function assetResponse(request:Request,params:{id:string;filename:string},access:AssetAccess){
  const missing=()=>new Response(null,{status:404,headers:privateHeaders});
  try{
    if(!/^[0-9a-f-]{36}$/.test(params.id))return missing();
    const asset=await access.readAsset(params.id);if(!asset||asset.name!==params.filename)return missing();
    const data=await access.readPortfolio();
    const publicReference=JSON.stringify(publicPortfolio(data)).includes(assetPath(asset));
    if(!publicReference&&!(await access.isOwner()))return missing();
    const headers={...privateHeaders,"Content-Type":asset.mime,"Content-Length":String(asset.size),"Accept-Ranges":"bytes","Content-Disposition":`${asset.mime==="application/pdf"?"attachment":"inline"}; filename="${asset.name}"`,"Content-Security-Policy":"default-src 'none'; sandbox"};
    if(request.method==="HEAD")return new Response(null,{headers});
    const bytes=await access.readBytes(asset);
    const range=request.headers.get("range");
    if(range){
      const invalid=()=>new Response(null,{status:416,headers:{...privateHeaders,"Content-Range":`bytes */${asset.size}`}});
      const m=range.match(/^bytes=(\d*)-(\d*)$/);if(!m||(!m[1]&&!m[2]))return invalid();
      const start=m[1]?Number(m[1]):Math.max(0,asset.size-Number(m[2]));
      const end=m[1]?(m[2]?Math.min(Number(m[2]),asset.size-1):asset.size-1):asset.size-1;
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=asset.size)return invalid();
      return new Response(new Uint8Array(bytes.subarray(start,end+1)).buffer,{status:206,headers:{...headers,"Content-Length":String(end-start+1),"Content-Range":`bytes ${start}-${end}/${asset.size}`}});
    }
    return new Response(new Uint8Array(bytes).buffer,{headers});
  }catch{return Response.json({error:"Fichier indisponible."},{status:503,headers:privateHeaders});}
}
