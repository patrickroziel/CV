import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { editorialOAuth } from "@/lib/server/editorial/adapter";
import { assertEnabled, editorialBase, EditorialError, type Principal } from "@/lib/server/editorial/config";
import { createEditorialMcp } from "@/lib/server/editorial/mcp";
import { normalizeEditorialCall } from "@/lib/server/editorial/mcp-args";
import { errorResponse, limitedText, privateHeaders } from "@/lib/server/editorial/http";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;

export async function POST(request:Request){
  try{
    assertEnabled();
    const origin=request.headers.get("origin");
    if(origin && origin!==editorialBase() && origin!=="https://chatgpt.com")throw new EditorialError("origin","Origine interdite.",403);
    if(!request.headers.get("content-type")?.includes("application/json"))throw new EditorialError("content_type","JSON requis.",415);
    let parsed;try{parsed=JSON.parse(await limitedText(request,3_000_000));}catch(e){if(e instanceof EditorialError)throw e;throw new EditorialError("invalid_json","JSON invalide.");}
    if(Array.isArray(parsed)||!parsed||typeof parsed!=="object")throw new EditorialError("invalid_request","Message MCP unique requis.");
    normalizeEditorialCall(parsed);
    let principal:Principal|null=null;
    const bearer=request.headers.get("authorization");
    if(bearer) {
      try{if(!bearer.startsWith("Bearer "))throw new EditorialError("invalid_token","Jeton Bearer requis.",401);principal=await editorialOAuth.authenticate(bearer.slice(7));}
      catch(e){const response=errorResponse(e);response.headers.set("WWW-Authenticate",`Bearer resource_metadata="${editorialBase()}/.well-known/oauth-protected-resource"`);return response;}
    }
    // Tool discovery is public; no private record is read without OAuth.
    const anonymous=["initialize","notifications/initialized","tools/list","ping"].includes(parsed.method);
    if(!principal&&!anonymous){const response=errorResponse(new EditorialError("invalid_token","Connexion propriétaire requise.",401));response.headers.set("WWW-Authenticate",`Bearer resource_metadata="${editorialBase()}/.well-known/oauth-protected-resource", scope="editorial:read"`);return response;}
    const server=createEditorialMcp(principal);
    const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
    await server.connect(transport);
    try{
      const response=await transport.handleRequest(request,{parsedBody:parsed});
      // JSON transport has completed the response here; no in-memory sessions on Vercel.
      const body=await response.text();
      return new Response(body||null,{status:response.status,headers:{...Object.fromEntries(response.headers),...privateHeaders}});
    }finally{await server.close();}
  }catch(e){return errorResponse(e);}
}
export function GET(){return new Response(null,{status:405,headers:{...privateHeaders,Allow:"POST"}});}
export function DELETE(){return new Response(null,{status:405,headers:{...privateHeaders,Allow:"POST"}});}
