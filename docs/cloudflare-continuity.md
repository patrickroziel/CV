# Continuité du 29 décembre 2026

Aucun accord DNS reçu. Ne pas modifier le domaine pendant la préparation.

## Service réduit

Adresse active https://patrickroziel-continuity.patrickroziel.workers.dev/fr/notes et sommaire /archive. Le secours historique https://patrickroziel-migration.patrickroziel.workers.dev/archive reste autonome. Ne pas transférer son déclencheur et ne jamais y déployer OpenNext.

La version de référence du 29 décembre à 9 h 40 sert 303 pages, dont les 297 initiales. Le Worker patrickroziel-continuity n'a ni secret, ni accès R2 direct, ni retour vers Vercel. Il appelle les services existants par liaison interne. SITE pointe sur patrickroziel-dynamic-sandbox, VAULT sur patrickroziel-media-sandbox et ARCHIVE sur patrickroziel-migration. Ces liaisons suivent les déploiements actifs. Geler les déploiements des trois cibles pendant une bascule et vérifier les versions dans cloudflare-migration-status.md. L'absence de DOMAIN_APPROVED interdit le domaine personnalisé. Le code est dans scripts/continuity-worker.mjs. Les méthodes autres que GET et HEAD sont interdites, les cookies et les autorisations ne sont pas transmis.

Avant d'utiliser cette copie, suspendre toute nouvelle publication sur le site historique, y compris via les anciens connecteurs, et vérifier que le coffre répond ready=true. Si la révision source change ou si son contrôle échoue, les pages et les index sont bloqués par précaution. Ne pas changer simplement l’ETag. Une copie retirée ne doit jamais être restaurée via l'archive. Les anciennes interactions restent sur le stockage source. Les actions J'aime, commentaire, modération et administration ne fonctionnent pas sur la copie. Ne pas annoncer une migration dynamique. La copie de préproduction exclut les robots et doit rester temporaire.

## Bascule temporaire uniquement après accord de Patrick

1. Reprendre un instantané des quatre A, des routes, du mode proxy, du certificat, du TTL et des versions. Si un paramètre a changé, réévaluer avant exécution. Le relevé du 29 décembre donne pour la racine 64.29.17.65 et 216.198.79.1, pour www 64.29.17.65 et 216.198.79.65. Les quatre A sont DNS seul, TTL 300, aucune route Worker. Certificat universel actif pour la racine et le wildcard. Laisser intacts media, MX, TXT Google, CNAME Bing et tous les autres enregistrements.
2. Contrôler que les URL réelles de production sont indisponibles ou que Patrick a explicitement choisi le mode temporaire. Contrôler /, /fr/notes, /fr/scope, /work, /fr/lights, un chapitre PL, l'édition ES et un média via la continuité. Vérifier les retraits intervenus depuis la capture. Confirmer l'absence de règle concurrente, de mise en cache HTML forcée ou de redirection vers l'origine.
3. Après accord, déployer le même script avec ses trois liaisons conservées et DOMAIN_APPROVED=yes. Préparer les deux routes exactes patrickroziel.com/* et www.patrickroziel.com/* vers patrickroziel-continuity. Activer le proxy sur les quatre A sans changer leurs cibles. Ne pas créer de domaine personnalisé qui remplacerait les A. Vérifier TLS, les redirections, les deux hôtes, le marqueur X-Site-Mode read-only et le refus POST. Les caches DNS peuvent conserver les anciennes réponses pendant le TTL. L'adresse workers.dev reste disponible.
4. Retour si Vercel est sain et que le propriétaire le valide, restaurer les quatre A en DNS seul avec TTL 300, conserver la continuité pour les caches résiduels puis retirer uniquement les deux routes temporaires et désactiver DOMAIN_APPROVED. Vérifier HTTPS, Google et Bing, revoir les révisions avant de réautoriser les écritures. Si Vercel est suspendu, ne pas renvoyer les visiteurs vers une origine indisponible.

## Bascule complète

Bloquée jusqu’à la validation du véritable stockage éditorial chiffré, de l’écrivain exclusif et du verrouillage de l’ancien chemin d’écriture. Rapprocher versions, UUID, éditions, métadonnées, médias, interactions et sauvegardes. Démontrer le retrait d’une référence réelle sur copie isolée sans toucher aux autres, tester les connecteurs personnels, la restauration, les redirections SEO, sitemap et politique d'indexation. Vérifier la parité sur un domaine de test avant accord distinct. Geler les écritures pour la dernière comparaison. Après toute écriture côté Cloudflare, ne jamais rouvrir l'ancien écrivain sans réconciliation.
