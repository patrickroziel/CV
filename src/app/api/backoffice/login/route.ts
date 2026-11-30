import { createHash } from "node:crypto";
import { ownerOAuthCredentials } from "@/lib/server/editorial/owner-oauth";
import { NextRequest, NextResponse } from "next/server";
import { authConfigured, createOAuthState, oauthCallbackUrl, OAUTH_STATE_COOKIE } from "@/lib/server/backoffice-auth";

export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  if (!authConfigured()) return NextResponse.json({ error: "Connexion privée non configurée" }, { status: 503 });
  const credentials=await ownerOAuthCredentials();
  if(!credentials)return NextResponse.redirect(new URL("/api/editorial/setup/github",process.env.BACKOFFICE_BASE_URL));
  const state = createOAuthState();
  const verifier=createOAuthState();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", credentials.clientId);
  url.searchParams.set("redirect_uri", oauthCallbackUrl(request));
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge",createHash("sha256").update(verifier).digest("base64url"));
  url.searchParams.set("code_challenge_method","S256");
  url.searchParams.set("login","patrickroziel");
  url.searchParams.set("allow_signup", "false");
  // No repo scope: the OAuth login verifies identity, never accesses private repositories.
  const response = NextResponse.redirect(url);
  if(request.nextUrl.searchParams.get("connect")==="1")response.cookies.set("pr_editorial_connect","1",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/backoffice",maxAge:600});
  const editorialRequest = request.nextUrl.searchParams.get("editorial_request");
  if (editorialRequest && /^[A-Za-z0-9_-]{43}$/.test(editorialRequest)) {
    response.cookies.set("pr_editorial_return", editorialRequest, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/backoffice", maxAge: 600 });
  }
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set("pr_github_verifier",verifier,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/backoffice",maxAge:600});
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/api/backoffice", maxAge: 600,
  });
  return response;
}
