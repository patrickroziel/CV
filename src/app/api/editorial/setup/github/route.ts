import {NextResponse} from 'next/server';
import {ownerOAuthCredentials,ownerSetup} from '@/lib/server/editorial/owner-oauth';
import {authConfigured,isBackofficeAdmin} from '@/lib/server/backoffice-auth';
import {editorialBase} from '@/lib/server/editorial/config';
import {sha256} from '@/lib/server/editorial/crypto';
import {errorResponse,escapeHtml,privateHeaders} from '@/lib/server/editorial/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){try{
  if(!authConfigured()||!process.env.EDITORIAL_CRYPTO_KEY) return new NextResponse('Configuration serveur incomplète.',{status:503,headers:privateHeaders});
  const configured=await ownerOAuthCredentials();
  let content:string,state:string|undefined;
  if(configured){
    content=await isBackofficeAdmin()?`<h1>Connexion GitHub prête</h1><p>Votre identité de propriétaire a été vérifiée. Les publications restent protégées par OAuth.</p><p>Dans ChatGPT sur le Web, ouvrez les applications puis « Ajouter un MCP personnalisé », si cette option est disponible sur votre compte.</p><p>Nom : Patrick Roziel Editorial</p><p>URL à renseigner :</p><pre>${escapeHtml(editorialBase())}/api/editorial/mcp</pre><p>Choisissez OAuth et validez les seules autorisations éditoriales affichées. Aucun secret à copier.</p><a href="https://chatgpt.com/plugins">Ouvrir les applications ChatGPT</a><p>La disponibilité dans vos conversations ordinaires sera confirmée par un premier test depuis ChatGPT. Le chapitre 1 attend toujours votre texte intégral validé.</p>`:`<h1>Vérifier mon identité</h1><a href="/api/backoffice/login?connect=1">Continuer avec GitHub</a>`;
  }else{
    const setup=await ownerSetup().start();state=setup.state;
    content=`<h1>Connecter mon édition à GitHub</h1><p>Ouvrez cette page dans Safari. GitHub utilisera votre session existante ou proposera vos moyens de connexion disponibles, dont une clé d’accès si elle est configurée.</p><p>Validez la création de l’application privée avec le compte <strong>patrickroziel</strong>. Elle reconnaît votre identité et ne demande aucun accès aux dépôts. Vous n’avez aucun secret à copier.</p><form action="https://github.com/settings/apps/new?state=${state}" method="post"><input type="hidden" name="manifest" value="${escapeHtml(JSON.stringify(setup.manifest))}"><button type="submit">Continuer sur GitHub</button></form><p>À votre retour, GitHub vous demandera de confirmer votre identité pour le site.</p>`;
  }
  const response=new NextResponse(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Connexion éditoriale — Patrick Roziel</title><body><main>${content}</main></body></html>`,{headers:{...privateHeaders,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; form-action https://github.com; frame-ancestors 'none'; base-uri 'none'"}});
  if(state)response.cookies.set('pr_editorial_setup',sha256(state),{httpOnly:true,secure:true,sameSite:'lax',path:'/api/editorial/setup/github',maxAge:600});
  return response;
}catch(e){return errorResponse(e);}}
