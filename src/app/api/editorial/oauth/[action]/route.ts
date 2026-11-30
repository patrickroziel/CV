import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { editorialOAuth } from "@/lib/server/editorial/adapter";
import { assertEnabled, EditorialError, editorialBase } from "@/lib/server/editorial/config";
import { errorResponse, escapeHtml, limitedText, privateHeaders, returnToClientHtml, validateBrowserOrigin } from "@/lib/server/editorial/http";
import { sha256 } from "@/lib/server/editorial/crypto";
import { authConfigured, isBackofficeAdmin } from "@/lib/server/backoffice-auth";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const CSRF_COOKIE="pr_editorial_consent";
const consentCookie={httpOnly:true,secure:true,sameSite:"none" as const,path:"/api/editorial/oauth/authorize",maxAge:600};
type Context={params:Promise<{action:string}>};

export async function GET(request:Request, context:Context) {
  try {
    assertEnabled();
    if ((await context.params).action!=="authorize") throw new EditorialError("not_found","Route absente.",404);
    if (!authConfigured()) throw new EditorialError("owner_login_unconfigured","Configurer la connexion GitHub du propriétaire avant d’activer OAuth.",503);
    const url=new URL(request.url);
    const id=url.searchParams.get("request")??await editorialOAuth.start(url.searchParams);
    const pending=await editorialOAuth.pending(id);
    if (!(await isBackofficeAdmin())) {
      return NextResponse.redirect(`${editorialBase()}/api/backoffice/login?editorial_request=${encodeURIComponent(id)}`,{headers:privateHeaders});
    }
    const csrf=await editorialOAuth.issueConsent(id);
    const digest=sha256(`${id}:${csrf}`);
    const response=new NextResponse(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Autoriser ChatGPT — Patrick Roziel</title><body><main><h1>Relier ChatGPT à mes publications</h1><p>Connexion réservée à Patrick Roziel. Ces permissions concernent uniquement Notes, Scope et le livre.</p><ul>${pending.value.scopes.map((s)=>`<li>${escapeHtml(s)}</li>`).join("")}</ul><p>Les outils ne peuvent pas modifier le profil, Work, Lights, les commentaires ou les likes.</p><form method="post" action="/api/editorial/oauth/authorize"><input type="hidden" name="request" value="${escapeHtml(id)}"><input type="hidden" name="csrf" value="${csrf}"><button type="submit" name="decision" value="allow">Autoriser cette connexion</button><button type="submit" name="decision" value="deny">Refuser</button></form></main></body></html>`,{headers:{...privateHeaders,"Referrer-Policy":"strict-origin","Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
    response.cookies.set(CSRF_COOKIE,digest,consentCookie);
    return response;
  } catch(e){return errorResponse(e);}
}

export async function POST(request:Request, context:Context) {
  try {
    assertEnabled();
    const {action}=await context.params;
    const raw=await limitedText(request,16384);
    if(action==="register") {
      if(!request.headers.get("content-type")?.includes("application/json"))throw new EditorialError("content_type","JSON requis.",415);
      let input;try{input=JSON.parse(raw);}catch{throw new EditorialError("invalid_json","JSON invalide.");}
      return NextResponse.json(await editorialOAuth.register(input),{status:201,headers:privateHeaders});
    }
    if(!request.headers.get("content-type")?.includes("application/x-www-form-urlencoded"))throw new EditorialError("content_type","Formulaire OAuth requis.",415);
    const form=new URLSearchParams(raw);
    if(action==="token") return NextResponse.json(await editorialOAuth.token(form),{headers:privateHeaders});
    if(action==="revoke") {await editorialOAuth.revoke(form);return new NextResponse(null,{status:200,headers:privateHeaders});}
    if(action!=="authorize")throw new EditorialError("not_found","Route absente.",404);
    validateBrowserOrigin(request);
    if(!(await isBackofficeAdmin()))throw new EditorialError("access_denied","Compte propriétaire requis.",403);
    const id=form.get("request")??"";
    const digest=sha256(`${id}:${form.get("csrf")??""}`);
    const cookie=(await cookies()).get(CSRF_COOKIE)?.value;
    const consent=await editorialOAuth.consumeConsent(id,digest,cookie);
    console.info(JSON.stringify({event:"editorial_consent",cookie:consent.cookie,cookieCorrespondance:consent.cookieCorrespondance,formulaire:consent.formulaire}));
    if(!consent.ok)throw new EditorialError("csrf","Ce formulaire n’est plus valable. Revenez dans ChatGPT, touchez Connecter, puis Autoriser cette connexion.",403);
    const response= form.get("decision")==="allow"
      ? new NextResponse(returnToClientHtml(await editorialOAuth.authorize(id,true)),{status:200,headers:{...privateHeaders,"Referrer-Policy":"strict-origin","Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"}})
      : new NextResponse("Connexion refusée. Vous pouvez fermer cette page.",{status:403,headers:privateHeaders});
    response.cookies.set(CSRF_COOKIE,"",{...consentCookie,maxAge:0});
    return response;
  }catch(e){return errorResponse(e);}
}
