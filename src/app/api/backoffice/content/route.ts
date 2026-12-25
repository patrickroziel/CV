import { ScopeValidationError } from "@/lib/server/scope-validation";
import {queueEnglish} from "@/lib/server/english-jobs";
import { NextResponse } from "next/server";
import type { PortfolioData } from "@/lib/types";
import { isBackofficeAdmin, validateOrigin } from "@/lib/server/backoffice-auth";
import { loadPortfolio, savePortfolio } from "@/lib/server/portfolio-db";
import { BlobConflictError } from "@/lib/server/json-blob";
import { PinQuotaError } from "@/lib/pinning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  if (!(await isBackofficeAdmin())) return NextResponse.json({ error: "Accès refusé." }, { status: 401, headers });
  try {
    const result = await loadPortfolio();
    return NextResponse.json({
      data: result.data,
      revision: result.revision,
      writeSeq: result.writeSeq,
      initialized: result.storage !== "snapshot",
      storage: result.storage,
    }, { headers });
  } catch {
    return NextResponse.json({ error: "Contenu indisponible." }, { status: 503, headers });
  }
}

export async function PUT(request: Request) {
  if (!(await isBackofficeAdmin())) return NextResponse.json({ error: "Accès refusé." }, { status: 401, headers });
  if (!validateOrigin(request)) return NextResponse.json({ error: "Origine interdite." }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > 3_000_000)
    return NextResponse.json({ error: "Contenu trop volumineux." }, { status: 413, headers });
  let body: string;
  try { body = await request.text(); } catch { return NextResponse.json({ error: "Corps illisible." }, { status: 400, headers }); }
  if (body.length > 3_000_000) return NextResponse.json({ error: "Contenu trop volumineux." }, { status: 413, headers });
  let data: PortfolioData, revision: number, incomingSeq = 0;
  try {
    const parsed = JSON.parse(body) as { data?: PortfolioData; expectedRevision?: number; writeSeq?: number };
    if (!parsed.data || typeof parsed.data !== "object" ||
        !parsed.data.profile || !Array.isArray(parsed.data.experiences) ||
        !Array.isArray(parsed.data.projects) || !Array.isArray(parsed.data.skills) ||
        !Array.isArray(parsed.data.education) || !Array.isArray(parsed.data.languages) ||
        !Array.isArray(parsed.data.socialPosts) ||
        typeof parsed.expectedRevision !== "number" || !Number.isSafeInteger(parsed.expectedRevision) ||
        parsed.expectedRevision < 0) throw new Error("JSON invalide");
    data = parsed.data;
    revision = parsed.expectedRevision;
    const seq = parsed.writeSeq;
    incomingSeq = typeof seq === "number" && Number.isSafeInteger(seq) && seq > 0 ? seq : 0;
  } catch { return NextResponse.json({ error: "Données ou révision invalides." }, { status: 400, headers }); }
  try {
    const saved = await savePortfolio(data, revision, incomingSeq);
    queueEnglish(true);
    return NextResponse.json({ revision: saved.revision, writeSeq: saved.writeSeq, stale: saved.stale }, { headers });
  } catch (error) {
    if (error instanceof PinQuotaError) return NextResponse.json({ error: error.message }, { status: 422, headers });
    if (error instanceof ScopeValidationError) return NextResponse.json({ error: error.message }, { status: 422, headers });
    if (error instanceof BlobConflictError) return NextResponse.json({ error: error.message }, { status: 409, headers });
    const message = error instanceof Error ? error.message : "Sauvegarde impossible.";
    console.error("portfolio save error", message);
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

/** Accept only pin metadata, not content. Existing CAS and quota checks still apply. */
export async function PATCH(request: Request) {
  if (!(await isBackofficeAdmin())) return NextResponse.json({error:"Accès refusé."},{status:401,headers});
  if (!validateOrigin(request)) return NextResponse.json({error:"Origine interdite."},{status:403,headers});
  if (Number(request.headers.get("content-length")??0)>32768) return NextResponse.json({error:"Modification trop volumineuse."},{status:413,headers});
  let revision: number, writeSeq: number, changes: Array<{id:string;pinned:boolean;pinnedAt:string|null}>;
  try {
    const body = await request.text();
    if (body.length>32768) throw new Error();
    const parsed = JSON.parse(body);
    if (!Number.isSafeInteger(parsed.expectedRevision)||parsed.expectedRevision<1||
        !Number.isSafeInteger(parsed.writeSeq)||parsed.writeSeq<1||
        !Array.isArray(parsed.changes)||parsed.changes.length<1||parsed.changes.length>100) throw new Error();
    revision=parsed.expectedRevision; writeSeq=parsed.writeSeq; changes=parsed.changes;
    const ids=new Set<string>();
    for(const c of changes){
      if(!c||typeof c.id!=="string"||!c.id.length||c.id.length>128||ids.has(c.id)||typeof c.pinned!=="boolean"||
        (c.pinned?typeof c.pinnedAt!=="string"||c.pinnedAt.length>40||!Number.isFinite(Date.parse(c.pinnedAt)):c.pinnedAt!==null)) throw new Error();
      ids.add(c.id);
    }
  } catch { return NextResponse.json({error:"Modification d’épingle invalide."},{status:400,headers}); }
  try {
    const current=await loadPortfolio();
    if(current.storage!=="r2") return NextResponse.json({error:"Contenu indisponible."},{status:503,headers});
    if(current.revision!==revision) return NextResponse.json({error:"Le contenu a changé. Recharge la page."},{status:409,headers});
    const byId=new Map(changes.map(c=>[c.id,c]));
    const posts=current.data.socialPosts;
    if(changes.some(c=>!posts.some(post=>post.id===c.id))) return NextResponse.json({error:"Publication introuvable."},{status:404,headers});
    const data={...current.data,socialPosts:posts.map(post=>{
      const c=byId.get(post.id);
      return c?{...post,pinned:c.pinned,pinnedAt:c.pinnedAt}:post;
    })};
    const saved=await savePortfolio(data,revision,writeSeq);
    return NextResponse.json(saved,{headers});
  } catch(error) {
    if(error instanceof PinQuotaError||error instanceof ScopeValidationError) return NextResponse.json({error:error.message},{status:422,headers});
    if(error instanceof BlobConflictError) return NextResponse.json({error:error.message},{status:409,headers});
    return NextResponse.json({error:"Sauvegarde de l’épingle impossible."},{status:503,headers});
  }
}
