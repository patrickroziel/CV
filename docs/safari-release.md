# Correctif Safari en production

## 30 décembre 2026 • correctif Safari en production

Autorisation explicite reçue. Seul patrickroziel-continuity a été déployé. Version 847802c3-7465-4bc9-a712-980652d75406 relue à 100 %, source scripts/continuity-safari-candidate.mjs. SITE, VAULT et ARCHIVE restent gelés. Aucun changement de DNS, HTTP/3, IPv6, 0-RTT ou de graphisme. La production reste en lecture seule.

Retour immédiat dans Cloudflare Workers → patrickroziel-continuity → Deployments → restaurer 9b68ed95-088a-43d6-ba52-a4b18b3a8e25 à 100 %, puis contrôler les deux hôtes et relancer /usr/bin/python3 scripts/check-public-safari.py avec requests. Ne pas reconstruire SITE. scripts/continuity-worker.mjs représente la version précédente.

Après déploiement, 303/303 pages HTML complètes en lecture seule, 48/48 autres destinations internes en HEAD et 113/113 médias en GET avec contenu non vide, type attendu et no-store, tous HTTP 200. Une référence inconnue renvoie 404. Apex et www refusent POST (405). Cinq routes vérifiées avec préchargement RSC (204 vide) puis navigation sans en-tête (200). Le contrôle de révision et les refus du coffre restent obligatoires. Aucun test destructif de révocation en production. L'essai personnel iPhone concernait le laboratoire.

## Historique de préparation avant accord

Le propriétaire a testé l’adresse de laboratoire sur iPhone sans nouveau message de perte de connexion. Il a demandé la préparation du déploiement. **Aucune modification de la production sans validation préalable.** Aucun changement de DNS, d’indexation ou de paramètres réseau prévu.

## Candidat

Seul le code de patrickroziel-continuity est concerné. Le candidat est scripts/continuity-safari-candidate.mjs. Ne jamais copier le laboratoire tel quel, il refuse le domaine personnalisé. Le candidat conserve la condition DOMAIN_APPROVED et le contrôle exact des hôtes de la version actuelle. Il reprend le chargement parallèle des dix pages d’entrée sans paramètres et la réponse vide 204 réservée aux préchargements Next RSC. Aucune page n’est communiquée avant validation. Les contrôles du coffre, les accès aux médias et le refus des écritures restent en place. Les mesures Server-Timing du laboratoire sont retirées. Aucun changement dans les traductions ni dans la compilation de Notes.

Le fichier scripts/continuity-worker.mjs reste le code actif de retour arrière. Ne pas modifier wrangler.dynamic.jsonc, ne pas lancer Wrangler, ne pas reconstruire SITE et ne pas déplacer les routes.

## Contrôles de préparation

- Exécuter node scripts/prepare-safari.mjs depuis la racine. Cette commande locale ne déploie rien. Elle vérifie les tests et affiche les empreintes des fichiers sans espaces périphériques et les liaisons attendues. Le candidat doit avoir l’empreinte SHA-256 290c3a7fe2e65cfb70ac529be9b583e5cd295e7be4e850ca36c4add2fcefb4f7.
- Le laboratoire doit être en version 04864121-40c9-442c-b14b-c7c37789b45a. Le contrôle python scripts/verify-safari.py utilise requests et ne cible que celui-ci. Il est lié à la version des pages 76b3c45332f7a8212531000e504356a2cd3ce68b.
- Le contrôle WebKit utilise Playwright Python avec WIDTH=390, WIDTH=768 et WIDTH=1440. Sur un réseau de confiance, laisser TEST_PROXY_ONLY absent. Ne pas conclure sur HTTP/3 à partir du proxy de test.
- Avant déploiement, vérifier les versions, les paramètres actifs et le statut des incidents. Si un élément diffère ou si la non-régression n’est pas validée, suspendre la promotion et réconcilier.

## Mise en ligne après autorisation seulement

1. Vérifier la version active 9b68ed95-088a-43d6-ba52-a4b18b3a8e25 à 100 %, conserver sa configuration et son code. Vérifier le retour possible vers cette version. Maintenir les liaisons SITE, VAULT, ARCHIVE et DOMAIN_APPROVED=yes. Préserver la date de compatibilité et tous les autres paramètres existants.
2. Téléverser uniquement le module candidat sous le nom index.mjs sur le Worker de continuité, sans modifier les trois services ni les DNS. S’assurer que la version relue correspond au candidat. Une version publiée devient immédiatement accessible aux visiteurs.
3. Vérifier immédiatement sur la racine et www le TLS, les vraies navigations vers Notes, Scope, Work et Lights, un chapitre polonais, l’article espagnol, un média autorisé, le refus d'une référence inconnue et les écritures interdites. Vérifier la différence entre le préchargement 204 et une navigation normale 200. Confirmer l'ouverture sur iPhone avec réseau mobile puis Wi-Fi. Filtrer les métriques HTTP sur requestSource=eyeball.
4. Si page vide, accès interdit exposé, média cassé, erreur de routage ou régression de navigation, restaurer à 100 % la version 9b68ed95-088a-43d6-ba52-a4b18b3a8e25. Contrôler à nouveau les deux domaines. Ne pas retourner vers Vercel. Consigner versions et résultats dans cloudflare-migration-status.md.
