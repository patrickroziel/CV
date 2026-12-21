# Audit de migration Cloudflare — 22 décembre 2026

## État et périmètre

Branche : `migration/cloudflare-workers`, créée depuis `main` au commit
`148eaac3fa145b68a10f6bd5df5f5f7cb221e438`. Le domaine, le DNS, le
déploiement Vercel et les connecteurs Editorial V2 de production restent intacts.
Le Worker de migration dispose d'une configuration distincte dans
`wrangler.migration.jsonc`. Ce document décrit l'état vérifié et les tests ; un
build local ne vaut pas validation d'un déploiement distant.

## Infrastructure actuelle vérifiée

| Élément | Constat |
| --- | --- |
| Dépôt | `patrickroziel/CV`, branche de production `main`, public. |
| Framework | Next.js 16.4.5, React 19.2, OpenNext Cloudflare 1.20.16 et Wrangler 4.157.0 dans le lockfile ; Node 24.x dans le projet Vercel. |
| Vercel | Projet `patrick.roziel`, déploiement de production READY, domaine `patrickroziel.com`, protection SSO des préproductions, Web Analytics actif. |
| Cloudflare | Zone du domaine active en plan de site Free ; sous-domaine Workers `patrickroziel`. Workers précédents : `patrickroziel-preview`, `patrickroziel-staging`, `patrickroziel-staging-check`. Le nouveau Worker `patrickroziel-migration` est distinct. |
| R2 | Buckets `patrickroziel-media` (production), `patrickroziel-staging-content` et `patrickroziel-staging-cache`. Les données de production n'ont pas été manipulées. |
| CI existante | La branche ancienne `cloudflare/staging-2026-12-02` est liée à Workers Builds pour le Worker `patrickroziel-staging` ; elle diverge de `main` de 89 commits. |

Les enregistrements A de l'apex et de `www` ne sont pas proxifiés par
Cloudflare ; le CNAME de `media.patrickroziel.com` vers R2 est proxifié. Aucun
enregistrement DNS n'a été changé. Depuis l'audit initial, le nouveau Worker
`patrickroziel-migration` est relié exclusivement à la branche de migration
par une configuration Workers Builds distincte.

### Application et dépendances

L'App Router comporte des routes anglaises et françaises pour Notes, Scope
(`air`), Lights, Shaped (`g`), Work, ainsi que les catégories, collections,
chapitres et pages dynamiques. Des routes génèrent les images sociales, le plan
du site et les métadonnées. Le routage linguistique et les aperçus sociaux
passent par `src/proxy.ts`.

Les API comprennent le portfolio, les commentaires, les mentions J'aime, la
recherche, les images de partage, l'envoi de médias R2, le back-office GitHub
OAuth et les endpoints MCP/OAuth d'Editorial V2. Les données de publication,
réactions, traductions, autorisations, sauvegardes et pièces privées sont des
JSON chiffrés dans R2 via l'API S3, avec révisions et écritures conditionnelles.
Les clés utilisées au build et au runtime ont été recensées par nom, sans
valeur : `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`,
`R2_STORE_PREFIX`, `EDITORIAL_CRYPTO_KEY`, `EDITORIAL_BASE_URL`,
`EDITORIAL_MCP_ENABLED`, `EDITORIAL_WRITES_ENABLED`,
`EDITORIAL_OAUTH_REDIRECT_URIS`, `BACKOFFICE_BASE_URL`,
`BACKOFFICE_SLUG`, `BACKOFFICE_SESSION_SECRET`,
`GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`. La traduction
utilise également les paramètres Google Cloud et un jeton OIDC Vercel.

### Compatibilité et écarts

| Surface | Observation et action requise |
| --- | --- |
| Next.js | OpenNext est déjà déclaré et transforme le build existant. Le bundle local se construit. `vinext check` annonce 94 % de compatibilité théorique (23 points pris en charge, une prise en charge partielle et un signalement dans un script d'import). Son traitement des images demande un optimiseur explicite et son initialisation change l'outillage de compilation. Pour cette branche, OpenNext limite les changements ; le test distant révèle cependant une limite CPU à résoudre. |
| Proxy | Le build OpenNext signale le middleware Node (`proxy.ts` Next 16) comme expérimental ; la documentation Cloudflare le classe encore non pris en charge. Vérifier les redirections, les langues et les aperçus sociaux à distance avant toute bascule. |
| Cache | `unstable_cache`, `revalidateTag`, `revalidatePath` et les réponses ISR sont utilisés. La configuration `open-next.config.ts` de `main` ne déclare aucun backend persistant de cache ni de cache de tags. La branche ancienne de staging possède R2, D1 et une queue DO, mais n'est pas transposable telle quelle sur `main`. Un résultat portfolio de 2 196 603 octets dépasse aussi la limite de cache Next.js de 2 Mo pendant le build. Avant la bascule, fournir des caches isolés, configurer la revalidation et vérifier la visibilité immédiate d'une publication. |
| Médias | `sharp` est importé dans deux routes d'images, avec traitement natif. Le build OpenNext réussit, mais cela ne démontre pas que les conversions fonctionnent dans Workers. Préparer une adaptation ou des dérivés statiques seulement après comparaison visuelle. `next/image` et les URL R2 doivent être testés. |
| Traduction | L'échange de l'en-tête `x-vercel-oidc-token` avec Google Workload Identity dépend de Vercel. Un autre mécanisme d'identité sans clé de service en dépôt sera nécessaire si cette fonctionnalité doit fonctionner sous Workers. Aucune identité Google n'a été créée ou modifiée. |
| Editorial V2 | Les endpoints, le chiffrement, OAuth GitHub et les sauvegardes restent dans le dépôt. La préproduction ne reçoit ni les clés privées ni les grants de production ; les fonctions Editorial sont donc désactivées tant qu'une identité et un stockage de test propres ne sont pas prêts. Les connecteurs de production restent sur le domaine actuel. |
| R2 | Le code existant utilise des clés S3 et des URL présignées. Les bindings R2 seuls ne remplacent pas cette API ; l'authentification S3 et l'envoi direct demandent une validation avec un bucket de test. |
| Tiers | GitHub OAuth, Google Cloud Translate et l'ancien domaine Cloudinary figurent dans les sources ; analytics Vercel est présent. Aucun nouveau service ni Neon. |

## Changements sur cette branche

- Nouveau `wrangler.migration.jsonc` ciblant `patrickroziel-migration`, sans route personnalisée, avec prefix de sandbox, Editorial désactivé et aucune clé R2.
- Garde dans `json-blob.ts` : même en présence accidentelle d'identifiants, un Worker de migration refuse tout bucket autre que `patrickroziel-staging-content` et tout prefix non isolé.
- L'ancienne route d'upload, qui accepte des clés arbitraires `patrick-roziel/*`, renvoie 403 dans ce Worker.
- `scripts/assert-cloudflare-migration.mjs` vérifie la configuration avant toute compilation distante et refuse les variables privées inattendues au build.
- `tests/cloudflare-migration.test.ts` vérifie le refus du bucket de production et du prefix de production.
- Journaux d'invocation activés sur le seul Worker de migration pour mesurer les échecs. Les builds automatiques excluent ensuite `docs/**` et `*.md` ; les commits de code sur la branche continuent à déclencher la CI.

## Vérifications faites

| Test | Résultat |
| --- | --- |
| `npm ci` | 748 paquets installés. |
| `npm run build` avec environnement preview isolé | Réussi ; 55 pages statiques générées, avertissement du cache 2 Mo. |
| `opennextjs-cloudflare build --config=wrangler.migration.jsonc` | Réussi ; avertissement du proxy Node expérimental. |
| `wrangler deploy --dry-run --config=wrangler.migration.jsonc` | Réussi après correction des chemins : 119 assets, bundle 25 937 KiB non compressé, aucune liaison au bucket de production. |
| Suite Editorial | 104 tests réussis. |
| Vérification de l'isolation | Réussie ; le test dédié passe. |
| `npx vinext@latest check` | 94 % compatibles selon son analyse statique ; images partiellement prises en charge, `__dirname` signalé dans `scripts/import-snapshot-to-defaults.mjs`. Ce contrôle ne valide pas le rendu et ne justifie pas une bascule d'outillage immédiate. |
| Prévisualisation locale Workers | Bloquée par `uv_interface_addresses returned Unknown system error 1` dans cet environnement. |
| Déploiement distant | Workers Builds a compilé et déployé le commit initial `8e0f6c955afc5f15fad4319cd8e00350a8ba0203`, puis `eab3f00ca749ed313729ca37d2449433d15bae81` avec les journaux, sur `patrickroziel-migration.patrickroziel.workers.dev`. Les liaisons vérifiées n'incluent aucun bucket R2 ni secret de production ; seulement assets, variables de sandbox et service lié à lui-même. |
| Test HTTP distant | `GET /file.svg` et un CSS Next.js : 200. Après le dernier déploiement, `/api/editorial/readiness` : 200 ; `/` a répondu 200 sur deux appels, puis 503. Des appels répétés à `/fr`, `/notes`, `/air`, `/lights`, `/g`, `/robots.txt`, `/sitemap.xml` et `/api/portfolio` : 503 avec `error code: 1102`. La préproduction n'est pas fonctionnelle. |

Les journaux d'invocation du Worker de migration confirment `exceededCpu` et
« Worker exceeded CPU time limit » pour `/notes` (184 ms CPU mesurées) et
`/api/portfolio` (10 ms). Deux invocations de `/` ont réussi avec environ
1 534 et 1 790 ms CPU, ce qui montre une variabilité d'exécution ou de limite
et ne permet pas de déduire le plan du compte. Le compte ne donne pas accès à
la lecture des abonnements Cloudflare. La préproduction ne doit pas servir de
base à une migration du domaine. Le Worker a une URL publique, y compris les
URL de version activées par défaut ; aucune donnée privée n'y est liée.

## Finances et dimensionnement

La facturation Vercel observée entre le 21 novembre et le 2 décembre contient
11 journées de Pro, total 7,33 USD, soit environ 20 USD par mois de tarif fixe
au rythme constaté ; l'API consultée ne fournit pas un mois complet. Les
statistiques Vercel montrent 2 768 pages vues en novembre et 1 349 en décembre
au moment de la mesure. Ces nombres ne donnent pas les requêtes dynamiques ni
le temps CPU, donc ne suffisent pas à chiffrer le fonctionnement Workers.

Workers Free : 100 000 requêtes/jour et 10 ms de CPU par invocation ; Workers
Paid : minimum 5 USD/mois, 10 millions de requêtes et 30 millions de ms CPU
inclus par mois, puis 0,30 USD/million de requêtes et 0,02 USD/million de ms.
Workers Builds Free : 3 000 minutes/mois, un build concurrent, timeout 20 min.
R2 Standard : 10 Go-mois, 1 million d'opérations A et 10 millions B gratuits
par compte et par mois ; le stockage R2 actuel est commun aux deux scénarios.
Le tarif R2 de stockage hors franchise passe de 0,015 à 0,0185 USD/Go-mois
en 2027 selon l'annonce Cloudflare. Sans accès à la facturation Cloudflare ni
mesure de CPU, budget prévisionnel conditionnel : 0 USD additionnel si la
version complète tient dans Workers Free et les franchises R2, ou à partir de
5 USD/mois si Workers Paid devient nécessaire. Le code 1102 observé rend le
scénario gratuit non démontré. Aucune souscription effectuée.

## Conditions de bascule et retour arrière

1. Diagnostiquer les erreurs 1102 et 500 sur le Worker isolé avec les métriques
   CPU/mémoire et les journaux d'invocation. Confirmer le plan actuel avant
   toute conclusion financière ou demande de changement de plan. Rendre la
   préproduction fonctionnelle avec ressources de test et secret de chiffrement
   distincts, sans OAuth de production.
2. Mettre en place les caches R2 et de tags isolés ; démontrer création,
   publication, revalidation, restauration et écriture concurrente sur données
   de test seulement. Vérifier toutes les pages et les URL FR/EN, le thème,
   les interactions, SEO et le rendu mobile/desktop.
3. Traiter les conversions `sharp` et l'identité Google Translate, puis
   reconnecter Editorial V2 de façon contrôlée avec origine et OAuth corrects.
   Préparer la stratégie de continuité du chiffrement et des clés R2 sans
   duplication de publications.
4. Après validation expresse dans une autre mission : prévoir fenêtre de
   bascule, relever la configuration DNS et Workers, réduire les écritures
   concurrentes pendant le transfert, router le domaine sur le Worker, puis
   surveiller les tests de publication et de restauration.
5. Si un test échoue, remettre l'ancien routage Cloudflare/DNS vers Vercel et
   conserver Vercel actif. Un rollback du code Workers ne restaure pas les
   données R2 ni les secrets ; protéger leurs sauvegardes et vérifier les
   révisions avant toute reprise d'écriture.

Sources techniques : code et configurations du dépôt, API en lecture des
comptes Vercel et Cloudflare, documentation officielle Cloudflare Workers,
Workers Builds et R2, documentation OpenNext Cloudflare du 22 décembre 2026.
