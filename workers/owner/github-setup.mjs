import { opaque, sha256 } from "./crypto.mjs";
import { EditorialError } from "./config.mjs";
const CONFIG = 'editorial-github-owner';
export class GitHubOwnerSetup {
    store;
    base;
    request;
    constructor(store, base, request = fetch){
        this.store = store;
        this.base = base;
        this.request = request;
    }
    async credentials() {
        return (await this.store.read(CONFIG))?.value ?? null;
    }
    async start() {
        if (await this.credentials()) throw new EditorialError('already_configured', 'La connexion GitHub est déjà configurée.', 409);
        const state = opaque();
        await this.store.write(`editorial-github-setup-${sha256(state)}`, {
            expires: Date.now() + 600000,
            used: false
        }, null);
        return {
            state,
            manifest: {
                name: 'Patrick Roziel Editorial',
                url: this.base,
                description: 'Identification du propriétaire du connecteur éditorial. Aucun accès aux dépôts.',
                public: false,
                hook_attributes: {
                    url: `${this.base}/api/editorial/setup/github`,
                    active: false
                },
                redirect_url: `${this.base}/api/editorial/setup/github/callback`,
                callback_urls: [
                    `${this.base}/api/backoffice/callback`
                ],
                default_permissions: {},
                default_events: [],
                request_oauth_on_install: false
            }
        };
    }
    async complete(state, cookie, code) {
        if (!/^[A-Za-z0-9_-]{43}$/.test(state) || sha256(state) !== cookie || !code || code.length > 200) throw new EditorialError('invalid_state', 'Autorisation expirée ou invalide.', 403);
        const key = `editorial-github-setup-${sha256(state)}`;
        const pending = await this.store.read(key);
        if (!pending || pending.value.used || pending.value.expires < Date.now()) throw new EditorialError('invalid_state', 'Autorisation expirée ou déjà utilisée.', 403);
        if (await this.credentials()) throw new EditorialError('already_configured', 'La connexion GitHub est déjà configurée.', 409);
        await this.store.write(key, {
            ...pending.value,
            used: true
        }, pending.etag);
        const result = await this.request(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, {
            method: 'POST',
            headers: {
                Accept: 'application/vnd.github+json',
                'User-Agent': 'patrick-roziel-editorial'
            },
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(15000)
        });
        if (!result.ok) throw new EditorialError('github_unavailable', 'GitHub n’a pas finalisé cette autorisation. Recommencez la connexion.', 502);
        const app = await result.json();
        if (app.owner?.id !== 307225840 || !app.id || !app.slug || !app.client_id || !app.client_secret || Object.entries(app.permissions ?? {}).some(([k, v])=>k !== 'metadata' || v !== 'read')) throw new EditorialError('owner_required', 'Application réservée au compte patrickroziel, sans permissions sur les dépôts.', 403);
        const config = {
            clientId: app.client_id,
            clientSecret: app.client_secret,
            ownerId: app.owner.id,
            appId: app.id,
            slug: app.slug
        };
        await this.store.write(CONFIG, config, null);
        return {
            configured: true
        };
    }
}
