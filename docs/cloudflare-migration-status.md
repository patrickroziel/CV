## 30 décembre 2026 • correctif Safari en production

Autorisation explicite reçue. Seul patrickroziel-continuity a été déployé. Version 847802c3-7465-4bc9-a712-980652d75406 relue à 100 %, source scripts/continuity-safari-candidate.mjs. SITE, VAULT et ARCHIVE restent gelés. Aucun changement de DNS, HTTP/3, IPv6, 0-RTT ou de graphisme. La production reste en lecture seule.

Retour immédiat dans Cloudflare Workers → patrickroziel-continuity → Deployments → restaurer 9b68ed95-088a-43d6-ba52-a4b18b3a8e25 à 100 %, puis contrôler les deux hôtes et relancer /usr/bin/python3 scripts/check-public-safari.py avec requests. Ne pas reconstruire SITE. scripts/continuity-worker.mjs représente la version précédente.

Après déploiement, 303/303 pages HTML complètes en lecture seule, 48/48 autres destinations internes en HEAD et 113/113 médias en GET avec contenu non vide, type attendu et no-store, tous HTTP 200. Une référence inconnue renvoie 404. Apex et www refusent POST (405). Cinq routes vérifiées avec préchargement RSC (204 vide) puis navigation sans en-tête (200). Le contrôle de révision et les refus du coffre restent obligatoires. Aucun test destructif de révocation en production. L'essai personnel iPhone concernait le laboratoire.

## Safari • candidat préparé après essai personnel

Patrick a ouvert le laboratoire sur son iPhone sans nouveau message de perte de connexion. Commit f38b3ec, voir [préparation et retour arrière](safari-release.md). Aucun changement en production. Version 9b68ed95-088a-43d6-ba52-a4b18b3a8e25 conservée. Le code actif et le laboratoire ont été comparés aux modules GitHub. Les contrôles locaux couvrent le candidat adapté au domaine, les deux hôtes, la navigation ordinaire, le refus des écritures, l’indisponibilité du coffre, le verrou source et la révocation. La variante compacte FR reste inactive.

Contrôles distants sur le laboratoire 04864121-40c9-442c-b14b-c7c37789b45a. 303 HTML, 48 destinations supplémentaires et 113 HEAD de médias avec longueur positive et no-store, tous HTTP 200. Préchargements RSC 204 sans corps et navigations normales 200. Le contrôle final WebKit Linux sur 390, 768 et 1440 px a affiché les 17 pages attendues, 4 langues échantillonnées, sans débordement ni image visible terminée en erreur. Aller-retour accueil/Scope réussi. 130 réponses de préchargement 204. Le proxy local impose une exception TLS dans le contexte de test uniquement.

La suite navigateur stricte reste rouge. Lors de la dernière passe, les exceptions concernent uniquement Google Video sur Work. Une comparaison directe à 390 px a reproduit deux erreurs Google Video sur chaque version. Aucun test de lecture vidéo complète réussi. Les premiers essais en navigation rapide ont également montré des requêtes annulées en quittant une page, notamment des préchargements sur les deux versions, et un délai du pilote sur un clic à 390 px non reproduit lors de la dernière passe. Conserver ces réserves et vérifier la vidéo sur appareil réel avant une validation sans réserve. Ne pas modifier le Worker actif, les DNS ni wrangler.dynamic.jsonc sans accord.

## Safari • 29 décembre 2026 en soirée, production inchangée

Commit cd942a2. Laboratoire https://patrickroziel-safari-lab.patrickroziel.workers.dev/ version 04864121-40c9-442c-b14b-c7c37789b45a. Worker séparé, uniquement sur workers.dev, sans clé, route de zone ni écriture. Liaisons internes SITE, VAULT et ARCHIVE en lecture seule. Les quatre versions actives du secours ont été recontrôlées et sont inchangées. Aucun accord pour intervenir sur le site en service.

Cloudflare GraphQL, domaine racine de 21 h à 23 h 25 Paris, httpRequestsAdaptiveGroups. Les 75 statuts 504 ont exclusivement requestSource=earlyHintsCache. Aucun 504 eyeball. Voir https://developers.cloudflare.com/logs/faq/504-origin-status-0/. Sur MobileSafari, TLS 1.3 et HTTP/3, 92 réponses 200, 4 redirections 302, 2 refus 404 sur les API de session et likes, 1 abandon 499 sans octets sur / à 23 h 00 min 09 s. À la même seconde, workersInvocationsAdaptive donne clientDisconnected sur continuity après 36,843 ms et media-sandbox après 7,450 ms, sans erreur Worker. Corrélation temporelle sans Ray ID commun prouvé. Quatre autres réponses 200 sur / pour ce navigateur dans la même seconde, aucune attribution certaine au même appareil. Pas de preuve de timeout R2 ni de défaut QUIC. 102 réponses 200 HTTP/2 et 100 HTTP/3 toutes clientèles confondues, aucun échantillon MobileSafari HTTP/2. Quantiles du temps total sur les invocations réussies, P50/P99 en ms, continuity 59,6/1035,3, media 125,3/1019,6, dynamic 11,0/404,2. Ne pas additionner ces quantiles.

Le certificat universel est actif, TLS minimum 1.0, TLS 1.3 zrt, 0-RTT, IPv6, HTTP/2, HTTP/3 et Brotli activés. Les paramètres ne démontrent pas la reprise effective des sessions. Proxy du banc incompatible avec QUIC direct et IPv6 forcé. Curl HTTP/2, 3 paires par hôte, 12 réponses 200. Connexion réutilisée sur chaque seconde requête. Dans le laboratoire, le contrôle du coffre prend 120 à 146 ms contre 10 à 13 ms pour SITE. Mesure sur ces six requêtes, pas une mesure R2 pure. Le laboratoire chevauche les lectures de pages publiques figées sans libérer la réponse avant validation du coffre. Refus et panne du coffre testés avec node scripts/safari-lab.test.mjs. Les médias passent toujours par le coffre.

WebKit 26.5 Linux en émulation iPhone 13, nouveaux processus sur / et /fr/notes. 6/6 production et 4/4 laboratoire final, HTTP/1.1 via proxy. Pour cette mesure seulement, validation du certificat du proxy ignorée dans le contexte local WebKit après échec de confiance. Aucun réglage TLS serveur changé. Ce test ne valide pas Safari physique. Comparaison séparée sur / après 14,5 secondes, 7 requêtes Next RSC de préchargement, 744 234 octets encodés en production, zéro en laboratoire via 204. Clic Scope fonctionnel. Refaire avec scripts/safari-webkit.py sur un réseau de confiance. Notes FR 1 439 204 octets décodés, environ 352 ko avec zstd. Environ 334 ko de descriptions supplémentaires hors français repérées dans les données React. La variante SAFARI_LAB_FR=1 de feed-preview.ts reste désactivée et non compilée. Tester l’expansion, les traductions et les changements de langue dans une construction entièrement distincte, jamais en touchant wrangler.dynamic.jsonc.

Prochaine étape, comparer sur iPhone réel plusieurs ouvertures avec heure exacte et réseau. Ne pas désactiver HTTP/3, IPv6, Early Hints ou 0-RTT sur la zone à partir de ces seules données.

## Situation active • 29 décembre 2026 après la suspension de Vercel

**Le domaine est déjà basculé en lecture seule.** Patrick rapporte la suspension à 11 h 59, son autorisation de la bascule temporaire, 14 réponses HTTP 200 sur 14 après propagation et la validation du refus des écritures. Le relevé Cloudflare confirme les deux routes, quatre A proxifiés avec IP initiales, les vérifications Google et Bing, DOMAIN_APPROVED=yes et les versions actives à 100 % ci-dessous.

| Worker à préserver | Version | Fonction |
| --- | --- | --- |
| patrickroziel-continuity | 9b68ed95-088a-43d6-ba52-a4b18b3a8e25 | patrickroziel.com/* et www.patrickroziel.com/* |
| patrickroziel-dynamic-sandbox | 43852db1-db78-4db6-87f2-0bcb858a28c7 | SITE, 303 pages |
| patrickroziel-media-sandbox | 5586d243-a31e-41f7-9cf9-7700c6505c88 | VAULT, 113 références et contrôle de révision |
| patrickroziel-migration | bbdcb930-1619-49f6-9302-9d94aedff6e9 | ARCHIVE, secours historique |

Ne pas modifier les DNS. Aucun redéploiement de ces quatre Workers sans validation préalable. Le nom dynamic-sandbox est trompeur, il sert le domaine. Ne pas modifier wrangler.dynamic.jsonc sur architecture/modular-shadow-v1, unique chemin surveillé par le déclencheur cfccbea0-6c2b-40fb-81be-307ee2d341bf. Dernière compilation observée 6a86ba12-903e-422c-912d-ce50d83a39f9. Ne pas toucher aux pointeurs R2 actifs, aux objets du coffre ni au portfolio. La révision globale protège les accès, sa modification peut entraîner une indisponibilité. Ne pas utiliser /guard du Worker owner pour tester, il cible les copies actives.

Le code du Worker de continuité vérifié sur Cloudflare renvoie X-Robots-Tag noindex, nofollow et robots.txt Disallow: /. Les vérifications DNS ne rétablissent pas l’indexation. Préparer le référencement hors production. Ne pas réactiver les écritures Vercel ou retirer les connecteurs existants. La bascule définitive et le retour arrière restent soumis à un nouvel accord explicite.

## Avancement dynamique séparé après bascule

Commit f758b8a sur architecture/modular-shadow-v1. Seul patrickroziel-editorial-lab a été redéployé, version f1aa1e0a-d09f-48a7-bb11-b994baaed619. Ses modules déployés et ses liaisons ont été relus. Il ne fait pas partie des liaisons du secours. Le code du studio sépare la révision de travail du dernier instantané approuvé, conserve les interactions par UUID et ne remplace la page et son index qu’après publication explicite. Une couverture du studio révoquée par référence reste bloquée lors de la restauration de cette référence. Aucun changement sur les droits des 113 copies historiques.

Le point d’entrée personnel patrickroziel-owner reste en version 70259f39-6570-4623-be77-029b4120b712. Son ancien /guard peut modifier le coffre actif. Le nouvel outil sandbox_cover et les corrections V2 sans retrait ont été testés localement avec OAuth de test, pas avec les applications ChatGPT personnelles. Le laboratoire ne publie pas les outils MCP du propriétaire. La prochaine étape est d’isoler le contrôle du coffre actif de l’API de test avant d’exposer les nouveaux outils à une session personnelle. Ne pas déclencher les builds historiques pour tester. Aucun transfert des brouillons ou commentaires vers le domaine.

R2 contient patrick-roziel/stores/reactions.json, enveloppe chiffrée de 1 140 octets datée du 30 novembre 2026 à 10 h 09 UTC. Empreinte stable lors de deux lectures. scripts/reactions-preflight.mjs contient la référence de comparaison et vérifie l’authentification sur une entrée fournie. Aucune clé de production récupérée, aucun déchiffrement réel, aucun comptage de visiteurs ni import historique. Identifier et réconcilier toutes les autres sources avant migration. Pour le référencement, scripts/seo-preflight.mjs prépare une liste XML candidate en mémoire depuis un inventaire de version approuvé. Vérifier les URL canoniques, redirections, langues, pages réellement indexables et le sitemap avant toute activation. Le secours conserve ses restrictions robots.

Contrôles Node 24 réussis sur données de test, node workers/owner/studio.test.mjs et node scripts/continuity-preflight.test.mjs. Ne jamais lancer ces tests avec une clé réelle. Les anciennes indications de production Vercel ci-dessous sont historiques.

## Historique antérieur à la bascule

## État de référence • 29 décembre 2026 à 9 h 40 Paris

Bascule DNS non autorisée. Production Vercel /fr/notes HTTP 200 au contrôle via le connecteur Vercel. Les anciens connecteurs restent en place. Lire [la procédure de bascule et de retour arrière](cloudflare-continuity.md). Avant tout changement vérifier que le portefeuille R2 n'a pas changé, vérifier les retraits et geler les écritures. Aucun basculement automatique.

**Candidat de lecture seule validé** — https://patrickroziel-continuity.patrickroziel.workers.dev/fr/notes. Conserver patrickroziel-continuity b3dcbeec-804b-491e-9a11-8067153f9b02, dynamic-sandbox 43852db1-db78-4db6-87f2-0bcb858a28c7, media-sandbox 5586d243-a31e-41f7-9cf9-7700c6505c88 et migration bbdcb930-1619-49f6-9302-9d94aedff6e9. Les versions antérieures mentionnées plus bas ne sont plus les cibles courantes. Geler wrangler.dynamic.jsonc qui est en mode extended et déclenche la reconstruction. Ne pas pousser sur la branche de secours.

Build 6a86ba12-903e-422c-912d-ce50d83a39f9 réussi pour le commit réellement servi 76b3c45332f7a8212531000e504356a2cd3ce68b. Les 297 routes préexistantes ont été conservées. Six pages annexes visibles ajoutées avec le composant original, soit 303 HTML 200. Les 48 chemins internes supplémentaires observés dans les ancres HTML répondent 200. Les 18 erreurs initiales ont été corrigées. Le contrôle ne valide pas toutes les actions après hydratation. 111 tests Editorial passés. Blocage des origines Vercel dans le rendu Next, le contrôle du service de lecture et les navigateurs de test. 18 navigations Chromium sur 390, 768, 1440 px, 4 langues échantillonnées, aucune requête interceptée vers les origines interdites, aucune exception JS, aucun débordement horizontal ni image visible terminée en erreur. Ne pas en déduire une traduction ES intégrale. Les 113 références du coffre ont passé les HEAD. Aucun retrait réel et aucune écriture de production.

**Limites de la bascule** — Les 101 publications sont une projection fixe. Les mises à jour du studio sont isolées. Les commentaires et les likes historiques n’ont pas été migrés ni rapprochés. Ne pas brancher le laboratoire sur la production. Le coffre et la passerelle exigent toujours la version source autorisée. Une modification du portfolio ou l’échec du contrôle peut suspendre la diffusion. Le test de révocation individuelle ne permet pas de supprimer cette vérification. La passerelle est en noindex temporaire. La bascule complète reste exclue. Prochaines étapes, consentements personnels distincts le 30 décembre, liaison sécurisée du producteur autorisé, validation de l’écrivain unique, des droits par objet et de la synchronisation, rapprochement des interactions puis validation SEO.

## 29 décembre • Contrôles sous panne simulée

La passerelle patrickroziel-continuity est maintenant en version b3dcbeec-804b-491e-9a11-8067153f9b02. La version initiale a passé le build 7921cc62-692a-4014-ba42-007977565a7d, 297 réponses HTML 200 et 16 chargements Chromium à 390, 768 et 1440 px, 4 langues échantillonnées, Vercel bloqué. Sur 52 destinations hors inventaire, 18 étaient en erreur. f580ddd sert le fil Lights pour les identifiants contenant des URL encodées sans aller chercher ces URL. 14 liens réparés. Les quatre restants correspondent à deux pages annexes visibles en deux langues. 76b3c45 étend la génération à ces pages approuvées seulement. Build 6a86ba12-903e-422c-912d-ce50d83a39f9 à contrôler avant de communiquer la version. Si nécessaire restaurer la version 1e70bfe9-e61e-4044-90e6-edc0b780dba6 du seul dynamic-sandbox. Ne jamais modifier migration.

Build 116da011-157f-4710-bd1b-31ae99764852 réussi. Les 113 références ont répondu 200 sur la passerelle, sans cache ni appel à Vercel. Sur un jeu de droits indépendant chiffré R2 dérivé des 113 chemins, les révisions d’essai ont donné 113, 113, 112 puis 112 accès. Les anciens droits sont refusés entre deux versions et une révision obsolète est rejetée. Aucun veto sur les objets réels. Cette preuve ne remplace pas l’intégration du producteur historique. La seule autorité sur les médias actuels reste le coffre, son ETag global et ses blocages individuels.

Production Vercel déclarée READY a69f3f9c. Dernière préproduction Vercel de la branche 9161e232, aucun de ces nouveaux commits n’a déclenché Vercel. Ne supprimer aucun déploiement.
 
## 29 décembre, préparation urgente avant 11 h Paris

Accord DNS absent. Consulter [la procédure de continuité](cloudflare-continuity.md). Le nouveau point d’entrée isolé est https://patrickroziel-continuity.patrickroziel.workers.dev/fr/notes. Version a8ba8cc6-2e72-4c89-8f6b-3c41d1e6d85d, code dff390f. Cibles à figer pendant les essais, dynamic-sandbox 1e70bfe9-e61e-4044-90e6-edc0b780dba6, media-sandbox 5586d243-a31e-41f7-9cf9-7700c6505c88, migration bbdcb930-1619-49f6-9302-9d94aedff6e9. Aucun accès aux bases privées par la passerelle. Le portfolio source conserve l’ETag attendu au contrôle, pas de réécriture.

dbc2afa, build 3b452034-fb5a-4cfe-92f6-8fbe5d42f3fa réussi. Les 297 routes du candidat 2fa596c répondent 200 avec HTML complet. Aucune source src ou poster absolue de patrickroziel.com repérée dans les pages par le test. 52 chemins secondaires distincts. Back-office owner 70259f39-6570-4623-be77-029b4120b712. Worker editorial-lab 346e181a-d763-4095-9b82-fbfc86e28a13. Sur R2 chiffré isolé, le module partagé workspace a matérialisé 4 éditions, deux visiteurs ont aimé et commenté, les messages en attente sont restés privés. Refus de la modération par un lecteur et du rejeu obsolète, approbation par le rôle éditeur, retrait, correction FR, republication et contrôle du commentaire et de la traduction ES. Essai retiré. Aucun compte personnel simulé sur le Worker propriétaire. Ne pas confondre avec l'import des interactions historiques, non réalisé. Les pages du studio se mettent à jour à la publication, la projection de 297 routes reste figée. Les connecteurs existants restent en place, consentements des remplaçants reportés au 30 décembre.

## 29 décembre 2026 • Studio isolé et restriction des médias

Patrick a confirmé la connexion GitHub sur iPhone. Changements 8c9e8f5 et f772b07. Version owner bc9062fb-8704-497a-90ee-5bd50f189528 et media-sandbox 5586d243-a31e-41f7-9cf9-7700c6505c88. Le build d5693094-edff-41ee-a263-bd60cf927041 a validé sur le réseau les deux métadonnées OAuth, les refus MCP 401 sans jeton, la redirection anonyme de /studio, le refus POST anonyme et /preview 200. Aucun changement de production, de DNS, du secours ou des applications habituelles.

**Reprise** — Créer séparément dans ChatGPT deux applications OAuth de test sur https://patrickroziel-owner.patrickroziel.workers.dev avec les chemins /api/editorial/mcp et /api/editorial/v2/mcp. Attendre le consentement personnel pour chaque ressource. Tester editorial_identity puis sandbox_list sur les deux. Vérifier la présence de sandbox_save avant de créer un essai synthétique FR, puis le relire et ajouter ES via l’autre application avec la révision reçue. Tester /studio avec ce même UUID, une couverture sans métadonnées privées, la publication volontaire sur /preview, deux navigateurs distincts, la modération, le retrait et la restauration. Les essais de cette séquence sur le nouveau studio avec stockage en mémoire ne remplacent pas cette validation distante. Les anciens succès du laboratoire R2 concernent un autre parcours.

**Limites** — Les pages /preview sont des essais indépendants en texte simple. Le site dynamique de 297 pages et les 101 publications ne consomment pas cet index. Étape suivante après consentement, adapter le service éditorial complet, ses droits et la projection du site avec un écrivain unique, vérifier les couvertures et les éditions structurées. Aucune bascule. Ne jamais lever le verrou global des médias sur simple constat de disponibilité, ni réinstaller une version qui ignorerait des blocages individuels. Build 8f3c4749-da42-4c76-8945-b2490ce73cd6 réussi. Projection R2 de 101 publications restaurée dans le répertoire temporaire du build, 332 objets distincts et 342 entrées. Les 113 HEAD distants du coffre sans Vercel ont renvoyé 200, longueur positive et no-store. /guard anonyme refusé 403. Aucun média réel révoqué. Veto testé sur deux copies synthétiques. Aucun client OAuth de test enregistré lors du dernier relevé. Reprendre au consentement des deux applications, sans relancer les contrôles déjà réussis.

## 29 décembre 2026 — connexion mobile, formulaire rétabli

Worker patrickroziel-owner version b65f4db9-af8b-4adb-a8fe-124d460360d9. Commits 31124e0 et 19b51f1. L'ancienne politique no-referrer pouvait entraîner Origin null pour le POST. Réponse 403 {} reproduite en fournissant cette origine. Le navigateur de Patrick n'a pas été instrumenté. Les formulaires HTML utilisent désormais strict-origin et /setup exige également un jeton associé à un cookie sécurisé. Ne jamais autoriser Origin null pour une écriture. Les erreurs de navigation 403 et 404 affichent un lien de retour. GET /setup redirige vers la page d'entrée.

Build 371da1fd-a1a5-45e2-80e2-6eca5a4b81c8 réussi sur le Worker réel. Navigation mobile 200 puis formulaire GitHub obtenu en HTTP 200 avec origine correcte sous Chromium en émulation iPhone. Pas de test physique Safari. Contrôles négatifs réussis pour origines étrangères, jeton erroné, callbacks invalides, routes inconnues, MCP anonymes et URI de retour étrangère. Le test s'arrête avant l'envoi à GitHub. Le premier contrôle 1970455a confondait requête CORS et navigation. Aucun assouplissement OAuth pour le faire passer.

Reprise utilisateur sur https://patrickroziel-owner.patrickroziel.workers.dev/ dans un nouvel onglet Safari. Attendre la confirmation GitHub personnelle. Ne demander ni code ni clé. VERIFY_LIVE est en mode owner-mobile, remettre release uniquement lors du prochain déploiement public de préproduction. Aucun remplacement du secours ou du candidat public. Production /fr/notes HTTP 200 au contrôle, sans garantie de maintien. Enregistrements Bing et Google présents, révision source du coffre inchangée. Les blocages de bascule ci-dessous restent ouverts.

## 28 décembre 2026 — préproduction 2fa596c, attente de connexion personnelle

Branche architecture/modular-shadow-v1. Aucun changement de production ou DNS. Présence des enregistrements Bing et Google constatée par lecture, sans copie des valeurs. Secours bbdcb930 à 100 %. Dernier déploiement Vercel observé 9161e232. Aucune bascule autorisée.

### Connexion
- e64f548, build 81f877eb-2ade-433b-8654-2a5db5a79ddf, Worker patrickroziel-owner version 3e287865-cae7-422a-aad2-41f4aa1bbe37. https://patrickroziel-owner.patrickroziel.workers.dev/ sert la création du manifeste GitHub privé puis la connexion à la console de test. Vérifications distantes réussies de la page, du formulaire, des métadonnées, du refus des callbacks invalides (403), des requêtes MCP anonymes (401) et des redirections étrangères (400). Le parcours OAuth positif n'a pas été effectué. Aucune session propriétaire ni connexion MCP observée au dernier contrôle.
- Attendre la création privée et l’accord GitHub de Patrick. Ne pas demander de code, secret ou URL de retour. Puis ajouter séparément deux connecteurs de test en OAuth sur ce même hôte, /api/editorial/mcp et /api/editorial/v2/mcp. Ne pas remplacer les actuels. Vérifier editorial_identity sur chacun. Ce Worker expose uniquement une vérification d’identité, sans droit de publication. Les interfaces du back-office et de MCP de production restent à brancher.
- 28d88ea, build 5ddac6bf-caae-4e99-82da-35ee556f1795. MULTI_OK da9b6092-41d0-4f76-86f5-021cb1b7c547 révision 10 retirée. Deux cookies distincts sous le rôle lecteur du laboratoire. Persistance, double like, retrait indépendant, modération refusée au lecteur, approbation puis rejet et révocation vérifiés à distance. Pas de raccordement des pages publiques ni d’import des anciennes réactions.
- 2fa596c, build b1fcf934-d44f-4954-92b0-e3e4e5a97004. Worker dynamique 1e70bfe9-e61e-4044-90e6-edc0b780dba6 à 100 %. 297 routes de base et deux variantes espagnoles. Une seule édition ES complète dans cette projection, l’article sur le sel. Titre visible et langue es vérifiés sur l’article, es sur le fil. 16 chargements à 390/768/1440 px, quatre langues échantillonnées, Vercel bloqué, aucune exception ou largeur excédentaire, 113 contrôles de médias, 111 tests. Pas de nouvelle mesure CPU ni de validation exhaustive de la traduction du site.
- Bloquants indépendants de OAuth. La génération publique b4cf53e9 est figée. Il manque le pont de publication autonome et la mise à jour des droits sur les 113 historiques. Ne pas retirer la vérification globale tant que le contrôle individuel depuis la source réelle n'est pas actif. Un changement de révision peut bloquer toutes les copies. Cloudflare ne possède aucun accès en écriture au contenu de production. Avant tout partage, verrouiller l’ancien écrivain, contrôler ETag, writeSeq et dernier état et tester reprise après interruption selon docs/cloudflare-cutover.md. Ne jamais promouvoir le laboratoire.

## 28 décembre 2026 — validation distante de 9ba1b41

Ne pas relancer les scénarios d’écriture en routine. Préproduction patrickroziel-dynamic-sandbox version 9b747e2e-14d1-42ab-a909-4f42b07cf18b à 100 %, build c416bee0-c8a1-437e-9427-54e6d774aba7. Secours indépendant bbdcb930 inchangé. Dernier déploiement Vercel observé 9161e232. Aucune bascule.

- 7bcdc04, build f8053296-0de8-4ab9-8ddf-d1c92b536693, REMOTE_CHAPTER_OK d28416d8-0ed7-4c95-a085-350989a5730a. Le véritable EditorialService exécuté par Workers Builds a créé un chapitre synthétique sur le Worker éditorial distant. Correction française, conservation anglaise, remplacement A vers B, retrait des droits sur A, restauration du seul champ couverture, nouvelle vérification des octets, retrait final. Quatre sauvegardes confirmées dans R2, 29 objets dans ce préfixe. Révisions 2 à 5 avec respectivement 14, 3, 1 et 5 modules modifiés. Rejeu idempotent vérifié. Identité technique de test, aucune session utilisateur ou connexion MCP réelle.
- 77b2e6a, le déclencheur du seul Worker dynamique exécute désormais scripts/deploy-sandbox.mjs. Le contrôle a lieu après le déploiement. Un échec du test ne restaure donc pas automatiquement la version précédente. Mode inspect sans écriture de site. L'exception React 418 venait de trois couvertures relatives refusées en hydratation. 9ba1b41 a limité la reconnaissance aux chemins du coffre. Différence de textes nulle sur Scope anglais et français, respectivement 446 et 453 éléments.
- Le navigateur a vérifié le SHA réellement servi dans release.json aux trois largeurs. 15 chargements HTTP 200 sans débordement, image terminée en erreur dans la zone visible ou exception JS, origines Vercel bloquées. 297 routes, 113 contrôles du coffre, 111 tests. Les liens Lights profonds sont routés par le Worker hors inventaire statique. Ne pas déduire une validation exhaustive des liens. FR, EN, PL observés. /notes?lang=es renvoie html lang=en. Préparer les variantes approuvées et les servir par langue sans traduction à la consultation. Ne pas simplement modifier lang.
- La version de secours reste indépendante et figée. L’accès aux 113 copies reste bloqué dès que l’ETag historique change. Le contrôle par média du laboratoire est limité aux objets synthétiques, sans accès aux anciennes clés. Ne pas rebrancher des données privées dans le Worker public.

### Conditions restantes avant bascule

1. Obtenir un accès propriétaire authentifié isolé par OAuth et tester le vrai parcours utilisateur des deux MCP et du back-office. Le Worker patrickroziel-editorial-lab 917c6230 utilise deux secrets techniques et ne sert pas de point de connexion utilisateur. Ne jamais donner LAB_EDITOR au navigateur.
2. Relier le flux canonique à une projection par génération avec révocation sur la source à chaque requête, verrou unique entre les plateformes et contrôle des retraits. Le pont de test ne régénère pas le site public. Préserver la source chiffrée, les traductions et les 113 originaux.
3. Raccorder le modèle multi-visiteurs et la modération authentifiée aux pages. Contrôler langues et liens puis appliquer uniquement après accord docs/cloudflare-cutover.md. Aucune modification du CNAME Bing.

## 28 décembre — premier parcours R2 réel

8715184, build b2019a97-67e2-464c-8151-8de97d9ed7da. LAB_COMPLETE 30b7865d-a305-4290-8d79-32bd670d05e0 révision 16, retirée en fin de test. Worker patrickroziel-editorial-lab, bucket patrickroziel-staging-content, préfixe patrick-roziel/sandbox/editorial-lab-v1/. Écritures AES-GCM, ETag, historique et modules séparés. Rôles techniques lecteur/éditeur distincts. Aucune clé de production. Aucune publication visible anonymement. Test scripts/test-remote-lab.mjs réussi, ne pas rejouer sans besoin. Auth refusée, conflit 409, brouillon, édition, quatre langues, publication, média PNG, édition sans recréer le média, likes, commentaire en attente, approbation, rejet, retrait 404 et restauration. Le lecteur de test représente un seul visiteur. Cette API de test est séparée du site et de MCP.

## 28 décembre 2026 — validation partielle, domaine inchangé

Préproduction 697097c, build c41217c9-32bf-422a-b652-a808f344b9c4, version c8c40015-b067-49f8-be0d-6d9fb38055f9 confirmée à 100 %. Secours bbdcb930 inchangé. Dernier déploiement Vercel observé 9161e232. 111 tests Editorial réussis dont le test chiffré des interactions sur transport simulé. 297 routes, 113 HEAD, 342 modules, 332 objets et 118 cartes dans chaque langue.

Chromium portable a visité le déploiement précédent d49db3f5 pendant la compilation, avant publication du candidat. 390, 768 et 1440 px, /fr/notes, /scope, /work, /fr/lights. 12 HTTP 200, zéro débordement horizontal et zéro image visible terminée en erreur au relevé après 2 secondes. Interception active, aucune requête vers les origines interdites observée. Des GET du coffre ont répondu 200. Une exception navigateur par largeur apparaît à l'étape Scope (compteur cumulatif 0,1,1,1). Le test suivant distingue chaque page et consigne une signature sans données personnelles. Le test navigateur reste diagnostique sur le bac, son échec interdit toute promotion.

À reprendre en priorité sur la version déployée. Diagnostiquer Scope, tester navigation et éditions PL/ES, installer une API éditoriale authentifiée distincte, uniquement avec clés de test et préfixe isolé. Le Worker public sert des assets et quelques routes GET, sans session, OAuth MCP ni mutations. Le test de panne ne garantit pas les API serveur ni toutes les intégrations. Ne pas recopier les secrets de production. Vérifier la révision active, les retraits de médias et les sauvegardes avant toute diffusion. Lire docs/cloudflare-cutover.md pour les deux scénarios et les quatre A de retour arrière.

## 28 décembre — cycle incrémental ba6f38b

Build 4c016f33-851b-4870-8948-098c2b8700b4. 110 tests Editorial réussis, contrôle de 113 médias et parité des 118 cartes dans les quatre langues. scripts/check-lifecycle.ts exécute sur copie en mémoire de la projection réelle six révisions incluant ajout, édition PL (deux modules), conflit, retrait et restauration. Aucune écriture éditoriale réelle. Le test supplémentaire editorial-reactions-sandbox utilise un transport S3 simulé et les fonctions de chiffrement et de modération du site.

Le déclencheur de json-blob vérifie la révision avant activation conditionnelle et recommence la projection au maximum trois fois. Ne jamais republier la mutation source en cas d'échec. Le manifeste privé inclut media/dependencies. Un consommateur doit encore comparer sa révision avec la source courante et appliquer la visibilité canonique. Le Worker public ne détient aucun secret éditorial. Ne pas brancher les connecteurs réels sur cette préproduction.

## 28 décembre 2026 — coffre actif en préproduction uniquement

Commit b4bb172, build 67366d9b-d88c-43dd-b943-ece73a840751 réussi, version b20f7e1c-fbbb-493d-8106-92387c8721d4. Import ponctuel 809b6d7c terminé (113 objets chiffrés et un manifeste). 435ab57 sépare capture et compilation. 3d4c01e a bloqué le déploiement à 286 routes. Conserver les URL source pendant le rendu, réécrire après rendu à longueur constante. Nouvelle compilation sans import, 332 objets vérifiés, 342 modules, 113 HEAD réussis avec déchiffrement et no-store, 297 routes. Trois tests Node réussis. Aucun nouveau déploiement Vercel observé depuis 9161e232.

Limite majeure de cette projection figée, toute modification de l’ETag du portfolio ou indisponibilité de son contrôle coupe les 113 médias. Ne jamais lever ce contrôle. Prochaine étape, produire une nouvelle génération complète autorisée à chaque publication, contrôler les retraits individuellement et commuter par écriture conditionnelle. Ne pas relancer capture-approved sur le manifeste actif. Vérifier les GET et affichages réels sur la nouvelle version avec Vercel bloqué côté navigateur, les cartes Lights et les quatre langues. Back-office, Editorial V2, modération et interactions non validés. Aucune bascule.

## 28 décembre 2026 — reprise après interruption

Branche architecture/modular-shadow-v1. 1b17b0e désactive les previews Vercel sur les branches Cloudflare. Dernière preview observée 9161e232, aucune sur 742615b0 et fb08ff9. Conserver les déploiements de production et de retour arrière. Aucun espace récupéré par suppression.

Build Cloudflare 29b38e20-8497-44af-8ae2-4d0aa106963c réussi, version 5a1e1681-84af-450a-bf9e-62a1bf985135. 332 objets R2, 342 modules, 101 publications, 297 routes avec blocage des origines Vercel dans les processus Next. Le contrôle ne couvre pas le navigateur. Capture séparée échouée au contrôle HTTP 500. Nouvelle tentative cc0fb608, build 809b6d7c-09fa-4d65-be7d-73db07cc01d7. MEDIA_CAPTURE_ONCE remis à 0. Ne pas renouveler les clés du coffre. /ready confirme seulement la révision. Ne jamais ignorer une révocation ou activer une liste partielle. Lancer node --test scripts/isolation.test.mjs pour tester localement le lecteur, le coffre et le blocage réseau.

### Bascule suspendue

1. Vérifier les 113 HEAD via scripts/verify-vault.mjs sur une copie de travail .shadow après restauration et contrôle de parité. Le script vérifie les accès sans modifier les sources. Vérifier les pages Lights suivantes et les URL relatives. Rejouer sans import, bloquer les origines Vercel dans le navigateur, contrôler FR EN PL ES, redirections, miniatures, médias et interactions.
2. Tester publication et retrait avec identités sandbox, index et révocation, puis commentaires, modération et restauration avant toute ouverture des écritures. Garder un seul écrivain et rapprocher les révisions avant et après bascule.
3. Exporter les enregistrements racine et www, TTL, proxy et routes. Vérifier TLS, canonicals et suppression du noindex uniquement sur la cible finale. Obtenir accord DNS explicite. Conserver le secours bbdcb930 et main a69f3f9.
4. Si erreur ou divergence, figer les écritures, conserver le journal et restaurer routes et DNS exportés si Vercel répond. Sinon proposer le secours en lecture seule après accord. Réconcilier les écritures avant réouverture.

## Record verified Cloudflare preview and remaining release gates

28 décembre 2026. https://patrickroziel-dynamic-sandbox.patrickroziel.workers.dev/fr/notes • code bb443dbc • build bd52a3c6-8499-4ce2-bfb8-a69746712a0e • version 082bb11c-1eb5-4329-9445-3d1216934b03 à 100 %. 297 pages, zéro repli HTML. Secours bbdcb930 inchangé à 100 %. Aucune modification de main, DNS ou abonnement.

Chrome /measure-lights, une passe après déploiement avec cache partagé, ordre témoin puis projection. HTML décodé 815336 → 399415 octets. 390 px 58 → 41 requêtes, 1899 → 1596 ms. 768 px 58 → 41, 1638 → 1928 ms. 1440 px 56 → 39, 2761 → 1348 ms. Pas de débordement horizontal. Pas de conclusion sur les appareils physiques ou la facture. Recherche « Chapitre 6 » testée, six résultats et ouverture correcte du premier.

Bascule exclue à ce stade. Prochain chantier prioritaire, accès indépendant aux médias chiffrés en conservant la révocation. Puis accès Editorial de test avec identifiants exclusivement sandbox, contrôle de session, modération et réactions, retrait immédiat, redirections, vérification des éditions par paramètres et chargement mobile. La projection éditoriale chiffrée n'alimente pas automatiquement la version publique. Retester sur une tablette physique et mesurer les octets compressés. Consulter docs/modular-architecture.md. Les sections antérieures sont historiques.

## Build public search indexes and batch Lights reaction reads

Build 28074312, version 5789f845, 297 pages et quatre ressources de fond, aucune récupération de page de secours. Test Chrome 390/768/1440 px, zéro débordement. Témoin 815336 octets HTML décodés, 115 cartes, contre 399415 octets et 24 au départ puis 118 sur la vue modulaire. Requêtes 60/60/57 contre 42/42/40. Durée en ms 3434/1628/1489 contre 1472/1762/1958, un passage par largeur, cache partagé. Les 3 cartes supplémentaires résultent du parcours du contenu complet avant réduction pour la navigation. Compteurs et commentaires réels non raccordés. Regroupement local testé avec 140 demandes, 121 identifiants distincts, 3 lots. Recherche déportée dans un Worker navigateur à la demande en préproduction uniquement.

## Bundle local backgrounds and test paginated Lights against the original feed

Contrôle navigateur sur abe6e9ef. Filtres 47 vidéos et navigation FR EN PL, 297 pages. Correction des fonds locaux manquants et du routage des cartes Lights. Comparaison avec témoin de même compilation via /measure-lights.

## Add repeatable staging checks and Worker access tests

Index et lots de cartes contrôlés dans Chrome sur /api/modules/lights. Résultats FR 24, EN 24, PL 24, ES 22 en dernière page. Les cinq invocations de contrôle ont consommé 1 à 2 ms CPU pour 490 à 829 ms de durée totale. Tests locaux 5/5. Vérificateur S3 fourni, non exécuté avec des clés S3. Les objets ont été vérifiés via le connecteur Cloudflare.

## Handle Scope canonical redirects during pre-render and add viewport checks

Le premier build Next a validé le typage et la parité, puis rencontré un 308 sur /scope. Rendu local via localhost, suivi limité aux chemins du sitemap et secours HTML public sans hydratation si besoin. Contrôle de largeurs via /measure-lights en sandbox.

## Stage incremental encrypted projections after conditional editorial saves

Projection R2 v2 vérifiée sur 332 objets distincts, lecture identique et manifeste daté par empreinte. API Lights limitée à 24 chemins via lights-current. La publication expérimentale est distincte et désactivée. Le hook partagé par Editorial et le back-office exige MODULAR_SHADOW=encrypted-v2, CLOUDFLARE_MIGRATION=1, stockage privé patrickroziel-staging-content, R2_STORE_PREFIX=patrick-roziel/sandbox/editorial-shadow-v2 et clé de test. Aucune clé créée. Test local de mise à jour isolée FR, retrait, panne et révision périmée réussi. Aucun branchement entre ce bac éditorial et le site public. Le délai auto-save reste à 200 ms, sérialisation différée.

## Build isolated Next pages and stream paginated Lights from R2

R2 staging, modular-v1, 217/217 objets écrits puis relus octet pour octet et manifeste immuable conservé. Aucun remplacement de current v1. Worker patrickroziel-dynamic-sandbox, liaison SHADOW vers patrickroziel-staging-content uniquement. Déclencheur cfccbea0-6c2b-40fb-81be-307ee2d341bf sur wrangler.dynamic.jsonc exclusivement. Test du rendu Next au build, assets publics et API paginée. Aucune opération éditoriale activée sur cette préproduction.

## Projection v2 et parité du sélecteur Lights

Le JSON public de référence a été reconstitué à l'identique sur 101 publications. 342 modules logiques, 332 contenus distincts. Comparaison exacte des 118 cartes sur quatre configurations linguistiques. Les 55 références de la v1 ne sont plus utilisées pour ce test. Validation en Node local avec imports TS adaptés. Pas encore de bascule.

# Mission 2 • 28 décembre 2026

**Les commandes de déploiement historiques ci-dessous sont obsolètes.** Secours figé sur patrickroziel-migration, version bbdcb930-1619-49f6-9302-9d94aedff6e9 à 100 %. Déclencheur limité à rescue/static-approved-only et déploiement bloqué par exit 1. Ne pas relancer un ancien build. Sur architecture/modular-shadow-v1, Wrangler migration et le contrôle associé ciblent exclusivement patrickroziel-dynamic-sandbox. Ne jamais utiliser un autre fichier Wrangler pour OpenNext.

En cas de suspension, communiquer immédiatement https://patrickroziel-migration.patrickroziel.workers.dev/archive. Avant bascule, vérifier les retraits depuis la capture, les pages et médias. Exporter DNS, routes et état proxy de l'apex et www. Après accord explicite seulement, utiliser une route temporaire vers le secours sur les hôtes proxifiés, sans modifier media ni les MX. Vérifier TLS, /archive, les quatre sections et l'absence de formulaires actifs. Les API restent indisponibles. Retirer les seules routes ajoutées et restaurer l'état DNS initial après contrôle de Vercel. Ne pas publier de nouvelle version du secours pour basculer.

Étape 2 sur architecture/modular-shadow-v1. Voir docs/modular-architecture.md. Tests Node 2/2. Projection locale du JSON public de 3 921 749 octets en 217 objets. Notes 74 entrées, 39 379 octets. Scope 27 entrées, 12 201 octets. Lights 55 références partielles en 3 pages dont la première pèse 9 369 octets. Mesures JSON brutes hors manifeste. Aucun gain réseau réel revendiqué. Prochaine étape, test R2 privé isolé et comparaison de parité avant branchement.

# Continuité de patrickroziel.com • 28 décembre 2026

## Point de départ vérifié

Lire l’audit du 22 décembre sur migration/cloudflare-workers. Ne pas repartir du staging cloudflare/staging-2026-12-02. Au départ main 7b601cc, migration 4cced74, écart GitHub +5/−51. Fusion 4cffbea avec conservation vérifiée des six fichiers propres à la migration. Branche migration/cloudflare-workers synchronisée avec la production par 2832973.

## Production

Vercel Hobby, projet patrick.roziel. PR #94, rescue/public-cpu-20261228, 8a6265e puis main a69f3f9, déploiement dpl_GFmRZDsz3seJ3WiBMspBm79y3ENh READY. Build incluant tests Editorial, SEO et éditions natives réussi. HTTP 200 après déploiement sur /fr/notes, /api/portfolio et une image /api/media/photo. Retour possible au déploiement dpl_DVLAJsbEA81fZi4RjjtXngsGFeeu ou revert du merge #94. Aucun changement de stockage ou DNS.

Alerte déclarée par Patrick à 300 % de 4 h, suspension annoncée le 29 décembre. Aucun sursis confirmé. Les logs Hobby groupés sur 45 minutes ne permettent pas d'attribuer le dépassement à une route. Ne pas déduire une réduction globale du microtest.

Le gzip niveau 3 et les tags Next existaient déjà. Simulation du snapshot avec métadonnées à zéro à partir du JSON public du 28 décembre, 3 921 796 octets UTF-8, 1 875 784 en gzip/base64. Surveiller la marge sous 2 Mio. La clé reste le contenu compressé exact du cache Next. Une seule chaîne décompressée par instance, échec évincé, nouvelle analyse JSON par lecteur pour éviter de partager des mutations. Test local Node 24, 20 lectures consécutives du même JSON public, somme CPU utilisateur et système 1,335 s puis 0,267 s, 20 puis 1 décompression. Tests changement de valeur, échec et concurrence réussis. Les conversions JPEG identiques en vol partagent une promesse par clé et largeur. Aucun changement de qualité. Redirection R2 dans la route photo en mode migration uniquement.

## Secours

Worker patrickroziel-migration, sous-domaine patrickroziel.workers.dev. Déclencheur d028ea83-6bcf-4c62-af8b-b3dfd62b5a5b limité à migration/cloudflare-workers. Build initial effcf1df-2ef6-4aed-a5de-29d3139d05ff. Consulter les logs Workers Builds avant toute relance. Les commandes de secours remplacent temporairement celles de l'audit sur ce seul déclencheur.

- Build `node scripts/assert-cloudflare-migration.mjs && node scripts/public-rescue.mjs`
- Déploiement `node scripts/assert-cloudflare-migration.mjs && npx wrangler deploy --config wrangler.rescue.jsonc`
- Pour reprendre OpenNext après mise à l'abri du secours, rétablir les deux commandes précédentes en remplaçant ce qui suit && par `npx opennextjs-cloudflare build --config=wrangler.migration.jsonc` et `npx opennextjs-cloudflare deploy --config=wrangler.migration.jsonc`. Attention, cela remplace le secours sur le même Worker. Ne jamais utiliser la configuration par défaut pour ce test.

Copie ponctuelle des pages HTML publiques du sitemap, sans authentification. /archive liste les pages capturées. Images R2 distantes. Pas de JS applicatif, de recherche interactive, de commentaires actifs, de likes, d'administration ou d'Editorial sur la copie. Les éléments dépendant de l'hydratation, vidéos, menus et traductions absentes du sitemap ne sont pas garantis. Le secours ne se met pas à jour après publication ou retrait. Vérifier les retraits avant toute diffusion. Ne pas basculer le DNS sans validation. Conserver la dernière version fonctionnelle si Vercel devient inaccessible.

## Suite technique

1. Vérifier couverture du sitemap et des éditions, liens directs, navigation mobile, médias et redirections. Tester les pages profondes avec Vercel indisponible. Garder noindex sur la préproduction.
2. Séparer à la publication un manifeste public versionné et des objets par publication et langue, avec bascule du manifeste après succès et conservation du stockage éditorial chiffré. Tester le retrait immédiat sans fuite et sans toucher la production. Éviter de déchiffrer ou de charger le catalogue pour une page.
3. En sandbox uniquement, tester cache OpenNext persistant, tags et revalidation sur édition, remplacement de Sharp pour les autres routes, sessions indépendantes de Vercel, traduction sans OIDC Vercel et connecteurs Editorial V2. Ne pas activer les écritures de production. Vérifier CPU à froid et à chaud et erreurs 1102. Le secours statique évite cette exécution sans réparer OpenNext.
4. Aucun abonnement autorisé. Workers Paid éventuel à partir de 5 USD/mois, 10 M requêtes et 30 M ms CPU inclus puis 0,30 USD/M et 0,02 USD/M respectivement. Avant activation vérifier R2 et Builds séparément, limiter limits.cpu_ms, surveiller volumes et alertes, préférer les assets statiques. Une limite par requête ne plafonne pas la facture mensuelle. Voir https://developers.cloudflare.com/workers/platform/pricing/ et https://vercel.com/docs/plans/hobby.

## Résultat vérifié du secours

Build réussi, version Cloudflare bbdcb930-1619-49f6-9302-9d94aedff6e9. https://patrickroziel-migration.patrickroziel.workers.dev/archive contient 297 entrées sur les 297 URL retenues parmi 315 URL uniques du sitemap et de ses alternates. 15 ressources locales, zéro page ignorée par la boucle. Contrôles navigateur sur Notes FR et EN (anglais sans préfixe), Scope, Work, Lights, chapitre 6 FR et épilogue PL. Styles et images observés, pas de test exhaustif mobile. 11 URL /pl/, aucune /es/. Le nombre de pages ne garantit pas l'intégralité des parties interactives. Le générateur doit avoir accès à la production au moment de la capture uniquement. Éviter les pushes automatiques supplémentaires sur la branche de migration pendant la suspension. Si une nouvelle capture échoue, ne pas supprimer la version déployée. Le déclencheur reste configuré pour le secours.
