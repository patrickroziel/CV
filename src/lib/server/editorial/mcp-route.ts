import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { editorialOAuth } from "@/lib/server/editorial/adapter";
import { assertEnabled, editorialBase, EditorialError, type EditorialMcpPath, type Principal } from "@/lib/server/editorial/config";
import { advertiseOpenAiFileInput, createEditorialMcp, editorialV2Instructions, editorialV2Version } from "@/lib/server/editorial/mcp";
import { normalizeEditorialCall } from "@/lib/server/editorial/mcp-args";
import { errorResponse, limitedText, privateHeaders } from "@/lib/server/editorial/http";

const anonymousMethods = ["initialize", "notifications/initialized", "tools/list", "ping"];

export function createEditorialRoute(resourcePath: EditorialMcpPath) {
  const identity = resourcePath === "/api/editorial/v2/mcp"
    ? { name: "Editorial V2", version: editorialV2Version, instructions: editorialV2Instructions }
    : undefined;
  async function POST(request: Request) {
    try {
      assertEnabled();
      const metadata = `${editorialBase()}/.well-known/oauth-protected-resource${resourcePath}`;
      const origin = request.headers.get("origin");
      if (origin && origin !== editorialBase() && origin !== "https://chatgpt.com") throw new EditorialError("origin", "Origine interdite.", 403);
      if (!request.headers.get("content-type")?.includes("application/json")) throw new EditorialError("content_type", "JSON requis.", 415);
      let parsed: { method?: string };
      try { parsed = JSON.parse(await limitedText(request, 3_000_000)); }
      catch (e) { if (e instanceof EditorialError) throw e; throw new EditorialError("invalid_json", "JSON invalide."); }
      if (Array.isArray(parsed) || !parsed || typeof parsed !== "object") throw new EditorialError("invalid_request", "Message MCP unique requis.");
      normalizeEditorialCall(parsed);
      const anonymous = anonymousMethods.includes(parsed.method ?? "");
      let principal: Principal | null = null;
      const bearer = request.headers.get("authorization");
      if (bearer) {
        try {
          if (!bearer.startsWith("Bearer ")) throw new EditorialError("invalid_token", "Jeton Bearer requis.", 401);
          principal = await editorialOAuth.authenticate(bearer.slice(7));
        } catch (e) {
          if (!anonymous) {
            const response = errorResponse(e);
            response.headers.set("WWW-Authenticate", `Bearer resource_metadata="${metadata}"`);
            return response;
          }
        }
      }
      if (!principal && !anonymous) {
        const response = errorResponse(new EditorialError("invalid_token", "Connexion propriétaire requise.", 401));
        response.headers.set("WWW-Authenticate", `Bearer resource_metadata="${metadata}", scope="editorial:read"`);
        return response;
      }
      const server = createEditorialMcp(principal, identity);
      const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await server.connect(transport);
      try {
        const response = await transport.handleRequest(request, { parsedBody: parsed });
        const raw = await response.text();
        const body = parsed.method === "tools/list" ? advertiseOpenAiFileInput(raw) : raw;
        return new Response(body || null, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...privateHeaders } });
      } finally { await server.close(); }
    } catch (e) { return errorResponse(e); }
  }
  function GET() { return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: "POST" } }); }
  function DELETE() { return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: "POST" } }); }
  return { POST, GET, DELETE };
}
