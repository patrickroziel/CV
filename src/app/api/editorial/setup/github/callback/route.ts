import {NextRequest,NextResponse} from 'next/server';
import {ownerSetup} from '@/lib/server/editorial/owner-oauth';
import {editorialBase} from '@/lib/server/editorial/config';
import {errorResponse,privateHeaders} from '@/lib/server/editorial/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){try{
 await ownerSetup().complete(request.nextUrl.searchParams.get('state')??'',request.cookies.get('pr_editorial_setup')?.value??'',request.nextUrl.searchParams.get('code')??'');
 const response=NextResponse.redirect(`${editorialBase()}/api/backoffice/login?connect=1`,{headers:privateHeaders});
 response.cookies.set('pr_editorial_setup','',{httpOnly:true,secure:true,sameSite:'lax',path:'/api/editorial/setup/github',maxAge:0});return response;
}catch(e){return errorResponse(e);}}
