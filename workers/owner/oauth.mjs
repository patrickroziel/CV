import { timingSafeEqual } from "node:crypto";
import { EditorialError, SCOPES, editorialBase, isEditorialResource, resourceUrl } from "./config.mjs";
import { opaque, sha256 } from "./crypto.mjs";
const equal = (a, b)=>{
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
};
const idPattern = /^[A-Za-z0-9_-]{43}$/;
const invalid = ()=>new EditorialError("invalid_grant", "Autorisation invalide ou expirée.", 400);
const scopes = (value)=>[
        ...new Set(value.split(/\s+/).filter(Boolean))
    ];
export function authorizationMetadata() {
    const base = editorialBase();
    return {
        issuer: base,
        authorization_endpoint: `${base}/api/editorial/oauth/authorize`,
        token_endpoint: `${base}/api/editorial/oauth/token`,
        registration_endpoint: `${base}/api/editorial/oauth/register`,
        revocation_endpoint: `${base}/api/editorial/oauth/revoke`,
        response_types_supported: [
            "code"
        ],
        grant_types_supported: [
            "authorization_code",
            "refresh_token"
        ],
        token_endpoint_auth_methods_supported: [
            "none"
        ],
        code_challenge_methods_supported: [
            "S256"
        ],
        scopes_supported: SCOPES,
        authorization_response_iss_parameter_supported: true
    };
}
export function protectedResourceMetadata(resource = resourceUrl()) {
    return {
        resource,
        authorization_servers: [
            editorialBase()
        ],
        scopes_supported: SCOPES.filter((s)=>s !== "offline_access" && (s!=="editorial:publish"||resource.endsWith("/v2/mcp"))),
        bearer_methods_supported: [
            "header"
        ]
    };
}
export class EditorialOAuth {
    store;
    constructor(store){
        this.store = store;
    }
    async client(id) {
        if (!idPattern.test(id)) throw new EditorialError("invalid_client", "Client OAuth inconnu.", 401);
        const record = (await this.store.read(`editorial-client-${sha256(id)}`))?.value;
        if (!record || record.expiresAt < Date.now()) throw new EditorialError("invalid_client", "Client OAuth inconnu.", 401);
        return record;
    }
    async register(input) {
        const allow = JSON.parse(process.env.EDITORIAL_OAUTH_REDIRECT_URIS ?? '["https://chatgpt.com/connector_platform_oauth_redirect"]');
        if (!Array.isArray(allow) || !allow.every((u)=>typeof u === "string" && u.startsWith("https://chatgpt.com/"))) throw new EditorialError("configuration", "Allowlist OAuth invalide.", 503);
        if (!Array.isArray(input.redirect_uris) || !input.redirect_uris.length || input.redirect_uris.length > 3 || !input.redirect_uris.every((u)=>typeof u === "string" && allow.includes(u))) throw new EditorialError("invalid_redirect_uri", "URI de retour non autorisée. Configurer exactement celle affichée dans ChatGPT.");
        if (input.token_endpoint_auth_method && input.token_endpoint_auth_method !== "none") throw new EditorialError("invalid_client_metadata", "Ce serveur utilise des clients publics avec PKCE S256.");
        if (input.grant_types && (!Array.isArray(input.grant_types) || !input.grant_types.every((t)=>[
                "authorization_code",
                "refresh_token"
            ].includes(t)))) throw new EditorialError("invalid_client_metadata", "Type d’autorisation invalide.");
        if (input.response_types && (!Array.isArray(input.response_types) || input.response_types.some((t)=>t !== "code"))) throw new EditorialError("invalid_client_metadata", "Type de réponse invalide.");
        const counterKey = `editorial-registrations-${new Date().toISOString().slice(0, 10)}`;
        const count = await this.store.read(counterKey);
        if ((count?.value.count ?? 0) >= 20) throw new EditorialError("rate_limit", "Limite quotidienne d’enregistrement atteinte.", 429);
        await this.store.write(counterKey, {
            count: (count?.value.count ?? 0) + 1
        }, count?.etag ?? null);
        const id = opaque();
        await this.store.write(`editorial-client-${sha256(id)}`, {
            id,
            redirectUris: input.redirect_uris,
            expiresAt: Date.now() + 365 * 86400000
        }, null);
        return {
            client_id: id,
            client_id_issued_at: Math.floor(Date.now() / 1000),
            redirect_uris: input.redirect_uris,
            token_endpoint_auth_method: "none",
            grant_types: [
                "authorization_code",
                "refresh_token"
            ],
            response_types: [
                "code"
            ]
        };
    }
    async start(params) {
        const client = await this.client(params.get("client_id") ?? "");
        const redirectUri = params.get("redirect_uri") ?? "";
        if (!client.redirectUris.includes(redirectUri)) throw new EditorialError("invalid_redirect_uri", "URI de retour invalide.");
        if (params.get("response_type") !== "code" || params.get("code_challenge_method") !== "S256" || !idPattern.test(params.get("code_challenge") ?? "")) throw new EditorialError("invalid_request", "Code et PKCE S256 requis.");
        const resource = params.get("resource") ?? "";
        if (!isEditorialResource(resource)) throw new EditorialError("invalid_target", "Ressource OAuth incorrecte.");
        const requested = scopes(params.get("scope") ?? "");
        if(requested.includes("editorial:publish")&&(!resource.endsWith("/v2/mcp")||!requested.includes("sandbox:draft")||!requested.includes("editorial:read")))throw new EditorialError("invalid_scope","Editorial V2 requis.");
        if (!requested.length || requested.some((s)=>!SCOPES.includes(s))) throw new EditorialError("invalid_scope", "Périmètre éditorial invalide.");
        const state = params.get("state") ?? "";
        if (!state || state.length > 2048) throw new EditorialError("invalid_request", "État OAuth requis.");
        const id = opaque();
        const authorization = {
            clientId: client.id,
            redirectUri,
            state,
            resource,
            challenge: params.get("code_challenge"),
            scopes: requested,
            expiresAt: Date.now() + 10 * 60000
        };
        await this.store.write(`editorial-authorization-${sha256(id)}`, authorization, null);
        return id;
    }
    async pending(id) {
        if (!idPattern.test(id)) throw invalid();
        const authorization = await this.store.read(`editorial-authorization-${sha256(id)}`);
        if (!authorization || authorization.value.expiresAt < Date.now() || authorization.value.used) throw invalid();
        return authorization;
    }
    async issueConsent(id) {
        const key = `editorial-authorization-${sha256(id)}`;
        for(let attempt = 0; attempt < 3; attempt++){
            const current = await this.pending(id);
            if (current.value.consentSecret && current.value.consentDigest && !current.value.consentUsed) return current.value.consentSecret;
            const secret = opaque();
            try {
                await this.store.write(key, {
                    ...current.value,
                    consentSecret: secret,
                    consentDigest: sha256(`${id}:${secret}`),
                    consentUsed: false
                }, current.etag);
                return secret;
            } catch (error) {
                if (attempt === 2) throw error;
            }
        }
        throw invalid();
    }
    async consumeConsent(id, digest, cookie) {
        const report = {
            cookie: cookie ? "présent" : "absent",
            cookieCorrespondance: !cookie ? "absente" : equal(cookie, digest) ? "réussie" : "échouée"
        };
        if (!idPattern.test(id) || !/^[a-f0-9]{64}$/.test(digest)) return {
            ok: false,
            ...report,
            formulaire: "échouée"
        };
        let current;
        try {
            current = await this.pending(id);
        } catch  {
            return {
                ok: false,
                ...report,
                formulaire: "expiré"
            };
        }
        const stored = current.value.consentDigest;
        const legacy = !stored && Boolean(cookie && equal(cookie, digest));
        if (stored ? current.value.consentUsed || !equal(stored, digest) : !legacy) {
            return {
                ok: false,
                ...report,
                formulaire: !stored ? "absent" : current.value.consentUsed ? "expiré" : "échouée"
            };
        }
        await this.store.write(`editorial-authorization-${sha256(id)}`, {
            ...current.value,
            consentDigest: digest,
            consentUsed: true
        }, current.etag);
        return {
            ok: true,
            ...report,
            formulaire: "correspondance"
        };
    }
    async authorize(id, owner) {
        if (!owner) throw new EditorialError("access_denied", "Compte propriétaire requis.", 403);
        const current = await this.pending(id);
        await this.store.write(`editorial-authorization-${sha256(id)}`, {
            ...current.value,
            used: true
        }, current.etag);
        const code = opaque();
        await this.store.write(`editorial-code-${sha256(code)}`, {
            ...current.value,
            expiresAt: Date.now() + 5 * 60000,
            used: false
        }, null);
        const redirect = new URL(current.value.redirectUri);
        redirect.searchParams.set("code", code);
        redirect.searchParams.set("state", current.value.state);
        redirect.searchParams.set("iss", editorialBase());
        return redirect.toString();
    }
    async issue(grantId, grant) {
        const access = opaque();
        await this.store.write(`editorial-access-${sha256(access)}`, {
            grantId,
            clientId: grant.clientId,
            expiresAt: Date.now() + 15 * 60000
        }, null);
        let refresh;
        if (grant.scopes.includes("offline_access")) {
            refresh = opaque();
            await this.store.write(`editorial-refresh-${sha256(refresh)}`, {
                grantId,
                clientId: grant.clientId,
                expiresAt: grant.expiresAt,
                used: false
            }, null);
        }
        return {
            access_token: access,
            token_type: "Bearer",
            expires_in: 900,
            scope: grant.scopes.join(" "),
            ...refresh ? {
                refresh_token: refresh
            } : {}
        };
    }
    async token(form) {
        const client = await this.client(form.get("client_id") ?? "");
        const resource = form.get("resource") ?? "";
        if (!isEditorialResource(resource)) throw new EditorialError("invalid_target", "Ressource OAuth incorrecte.");
        if (form.get("grant_type") === "authorization_code") {
            const code = form.get("code") ?? "", verifier = form.get("code_verifier") ?? "";
            if (!idPattern.test(code) || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) throw invalid();
            const record = await this.store.read(`editorial-code-${sha256(code)}`);
            const challenge = Buffer.from(sha256(verifier), "hex").toString("base64url");
            if (!record || record.value.used || record.value.expiresAt < Date.now() || record.value.clientId !== client.id || record.value.redirectUri !== form.get("redirect_uri") || record.value.resource !== resource || !equal(record.value.challenge, challenge)) throw invalid();
            await this.store.write(`editorial-code-${sha256(code)}`, {
                ...record.value,
                used: true
            }, record.etag);
            const grantId = opaque();
            const grant = {
                resource,
                subject: "307225840",
                clientId: client.id,
                scopes: record.value.scopes,
                expiresAt: Date.now() + 30 * 86400000,
                revoked: false
            };
            await this.store.write(`editorial-grant-${sha256(grantId)}`, grant, null);
            return this.issue(grantId, grant);
        }
        if (form.get("grant_type") === "refresh_token") {
            const token = form.get("refresh_token") ?? "";
            if (!idPattern.test(token)) throw invalid();
            const record = await this.store.read(`editorial-refresh-${sha256(token)}`);
            if (!record || record.value.clientId !== client.id || record.value.expiresAt < Date.now()) throw invalid();
            const key = `editorial-grant-${sha256(record.value.grantId)}`;
            const grant = await this.store.read(key);
            if (!grant || grant.value.resource !== resource || grant.value.revoked || grant.value.expiresAt < Date.now()) throw invalid();
            if (record.value.used) {
                await this.store.write(key, {
                    ...grant.value,
                    revoked: true
                }, grant.etag);
                throw invalid();
            }
            if (form.get("scope") && scopes(form.get("scope")).sort().join(" ") !== [
                ...grant.value.scopes
            ].sort().join(" ")) throw new EditorialError("invalid_scope", "Le renouvellement ne change pas les permissions.");
            await this.store.write(`editorial-refresh-${sha256(token)}`, {
                ...record.value,
                used: true
            }, record.etag);
            return this.issue(record.value.grantId, grant.value);
        }
        throw new EditorialError("unsupported_grant_type", "Type d’autorisation non pris en charge.");
    }
    async authenticate(bearer, resource) {
        if (!idPattern.test(bearer)) throw new EditorialError("invalid_token", "Connexion OAuth requise.", 401);
        const access = (await this.store.read(`editorial-access-${sha256(bearer)}`))?.value;
        if (!access || access.expiresAt < Date.now()) throw new EditorialError("invalid_token", "Session OAuth expirée.", 401);
        const grant = (await this.store.read(`editorial-grant-${sha256(access.grantId)}`))?.value;
        if (!grant || grant.resource !== resource || grant.revoked || grant.expiresAt < Date.now() || grant.clientId !== access.clientId || grant.subject !== "307225840") throw new EditorialError("invalid_token", "Connexion révoquée.", 401);
        return {
            subject: grant.subject,
            clientId: grant.clientId,
            grantId: access.grantId,
            scopes: grant.scopes
        };
    }
    async revoke(form) {
        const client = await this.client(form.get("client_id") ?? "");
        const token = form.get("token") ?? "";
        if (!idPattern.test(token)) return;
        const access = await this.store.read(`editorial-access-${sha256(token)}`);
        const record = access ?? await this.store.read(`editorial-refresh-${sha256(token)}`);
        if (!record || record.value.clientId !== client.id) return;
        const key = `editorial-grant-${sha256(record.value.grantId)}`;
        const grant = await this.store.read(key);
        if (grant) await this.store.write(key, {
            ...grant.value,
            revoked: true
        }, grant.etag);
    }
}

