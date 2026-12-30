## Lecteur candidat après 128966a

scripts/domain-publications.mjs délègue à navigation-release pour le site figé. Les 257 URL SEO et les 46 autres chemins de la génération 76b3c453 sont réservés. Actualiser scripts/reserved-pages.mjs et les trois CSS du lecteur si la génération change. Le lecteur HTML assemble les fragments enrichis du snapshot en lecture seule avec canonical, hreflang, titre, couverture et navigation. Il utilise les classes existantes mais sa parité avec le lecteur React complet reste à vérifier. Pas d'activation publique ni de remplacement des pages historiques.

PUBLICATION_HTML_READY conserve sa sémantique UUID@révision. PUBLICATION_FOLLOW_IDS est une autorisation distincte, facultative, pour suivre les révisions publiées par le propriétaire de chaque UUID indiqué, sous réserve de la liste DOMAIN_PUBLICATIONS côté owner et des quatre fragments cohérents. Laisser ces variables absentes en production. La recherche expose les champs pondérés du moteur existant, à raccorder encore à son interface. LightsFeed charge par lots supplémentaires les couvertures, citations, vidéos et visuels directs du domaine média autorisé. Les liens externes et intégrations complexes ne sont pas déclarés équivalents. Le préchargement paginé n'est pas actif sur SITE. Tester scripts/check-v2-stream.mjs et workers/owner/delivery.test.mjs avant tout changement de contrat.

## Intégration V2 progressive • 30 décembre 2026

Les données de carte sont projetées à la publication depuis l'édition validée. La date de première publication, le classement français, le sous-titre localisé, l'extrait et la couverture sont portés par le cliché publié. La sauvegarde d'un brouillon ultérieur ne modifie pas ce cliché. La copie historique reste distincte, sans écrasement de la source.

Dans une compilation isolée, NEXT_PUBLIC_V2_FEEDS=1 raccorde NotesFeed et AirFeed aux cartes V2 via usePublicationStream. Désactivé par défaut. Les cinq cartes montées progressivement dans le navigateur restent indépendantes des lots réseau de 24. Les nouvelles cartes sont fusionnées sans remplacer un UUID existant. Les liens localisés sont fournis par PublicationPaths. À chaque page, la génération calculée sur les UUID et révisions évite de fusionner deux états. Le changement de langue annule les requêtes. En cas d'échec, la vue historique reste disponible. L'édition ne lit jamais ce flux.

scripts/domain-publications.mjs reste hors production. Le flux, la recherche /api/publications/{lang}/search et le supplément du sitemap exigent PUBLICATION_HTML_READY, liste explicite id@révision séparée par des virgules. Ne déclarer une révision que si ses quatre pages HTML sont servies et validées. Le contrôle ne fabrique pas ces pages. Les routes de lecture JSON restent protégées par DOMAIN_PUBLICATIONS et les conditions du coffre. Une liste d'habilitation de production ne doit jamais inclure les données de test. Le prochain raccordement devra automatiser la confirmation des quatre rendus par un manifeste publié atomiquement avec la révision. Ne pas utiliser une approbation manuelle comme solution définitive.

## Passerelle de lecture V2 • 30 décembre 2026

Le point d'entrée candidat scripts/domain-publications.mjs conserve seo-continuity pour les autres routes. Il exige le domaine approuvé, PUBLICATIONS_ENABLED=yes, la liaison PUBLISHER vers owner et le coffre prêt. Aucun cookie transmis. Owner exige une liste explicite DOMAIN_PUBLICATIONS d'UUID séparés par des virgules. Laisser ces options absentes en production. Le nom interne seul ne constitue pas un contrôle d'identité.

GET /api/publications/{lang}/index et /api/publications/{lang}/{uuid}/{revision}/page ou /cover. Projections des nouvelles publications riches uniquement. La transaction studio-active reste l'unique point de publication. Les pages sont préparées à la publication, les listes et références Lights dérivées à la lecture. Vérifier les quatre références et relire l'ETag avant réponse. En cas de retrait ou changement de révision, relire l'index. Ne jamais réutiliser une couverture en cache. Les corrections des sources historiques restent exclues jusqu'au raccordement de leur garde individuelle.

Exécuter node workers/owner/delivery.test.mjs pour la régression locale du contrat. Vérifie le refus par défaut, le brouillon, les quatre fragments, Lights, la révocation, le retrait et le refus si le coffre est indisponible. Ce test ne couvre ni le navigateur ni la liaison distante. Retour arrière avant activation par maintien des versions actives, sans toucher à R2.

## Nouvelle chaîne Editorial V2 • 30 décembre 2026

Voir [les contrats et la procédure](editorial-v2-cloudflare.md). Les outils d’écriture préparent et enregistrent des brouillons privés sur le Worker Cloudflare. La publication explicite dans le studio met à jour la préproduction. Les données historiques restent en lecture seule. La configuration de l'émetteur OAuth est verrouillée sur le domaine du Worker. Aucune variable Vercel requise par le code de workers/owner. Aucune dépendance aux archives pour les nouvelles éditions. Les procédures antérieures décrivent les états successifs du projet.

## Rendu riche privé et convergence Editorial V2

Le Worker owner 1.3.0 expose source_preview et source_correct avec les huit outils précédents. La prévisualisation privée reconstruit uniquement des balises autorisées. Les attributs libres, scripts, styles et iframes du texte original ne sont jamais réinjectés. Les images du coffre passent par les URL publiques contrôlées. Liens vers YouTube et X, vidéos directes sans préchargement, carrousels sous forme de figures, titres, notes, citations et renvois. Il ne s'agit pas encore du rendu Next public. Un rendu sans référence manquante ne garantit pas la disponibilité de chaque ressource.

source_correct opère sur la copie française privée d'une source. Révision et occurrence unique obligatoires. La structure et les marqueurs restent contrôlés, la validation personnelle est à renouveler. Aucune publication directe. Le studio ne rend pas les traductions absentes de la projection comme si elles étaient approuvées. FR validé personnellement puis traduction intégrale EN, PL, ES. Préserver les originaux et leurs UUID.

La cible est une seule application Editorial V2. Avant de retirer les autres, rapprocher les capacités historiques (préparation, commit, vérification, restauration, téléversement, vidéo, images, liens, notices et Lights), le rendu par langue, les droits et sauvegardes. Vérifier la réauthentification personnelle et la liste effective des outils. Le Worker expose des fonctions de test qui n'ont pas encore la parité avec l'ancien connecteur.
 
## Sources de travail du studio Cloudflare

library.mjs verrouille le manifeste projection-v2 par empreinte puis chaque objet par son empreinte. source_list, source_read et source_draft complètent sandbox_cover et les outils précédents. La copie privée associe UUID, version de projection et empreinte FR. Les éditions sources et métadonnées restent immuables. Ne jamais rendre le HTML de travail directement. Structure, marqueurs, liens et visibilité devront être rapprochés avec les sources actives avant de produire un rendu riche assaini. Le verrou de publication reste obligatoire jusqu'à ce rapprochement. Le studio de test ne peut pas piloter le coffre par /guard.

## Règle éditoriale permanente du 30 décembre 2026

Rédaction française, validation personnelle de la révision enregistrée par Patrick, traduction intégrale anglaise, polonaise et espagnole. La validation est liée à la référence immuable française. Chaque traduction déclare la référence validée. Un nouveau texte français impose une nouvelle validation et la mise à jour des trois traductions. Le studio de test ne publie que sur action personnelle après ces contrôles. Le remplacement de la couverture ne modifie pas le texte de référence. Le studio est limité au texte simple, ne pas y importer un chapitre riche en l’aplatissant. Voir cloudflare-migration-status.md pour les limites de production et le rapprochement des interactions.

## Limite de production depuis la bascule du 29 décembre 2026

Le [registre de continuité](cloudflare-continuity.md) identifie les quatre Workers gelés. Les liaisons SITE, VAULT et ARCHIVE du Worker principal suivent les versions actives. Toute expérimentation doit rester sur des chemins de stockage séparés de la projection et des médias actifs. Ne pas utiliser le bouton de blocage historique comme outil de test. L'ancien site Vercel est suspendu.

## Studio isolé après bascule

Les versions de travail des éditions et des couvertures sont privées. Le champ published contient la révision approuvée, les références des pages préparées et la couverture. La publication remplace le pointeur et son index par écriture conditionnelle, sans écraser un changement concurrent. Le retrait masque toutes les éditions du document. La révocation de la couverture publiée concerne sa référence dans le studio, y compris si une ancienne révision est restaurée. Un nouveau fichier est une nouvelle référence. Les interactions restent séparées par UUID. Un ancien lecteur ne doit jamais réinterpréter un brouillon comme une page publiée.

L’outil sandbox_cover du code MCP accepte une couverture de brouillon PNG ou JPEG en base64, au plus 450 000 octets, avec le droit sandbox:draft et une révision attendue. La vérification de signature de fichier ne nettoie pas les métadonnées. Utiliser uniquement des images de test sans métadonnées privées. Le texte reste simple et les fichiers ne sont pas publiés automatiquement par le connecteur. La mise en ligne du module sur le laboratoire ne change pas la version personnelle.

## Préparation des pages et contrôles de révocation

Le module workspace commun à owner et editorial-lab prépare les fragments de texte échappés avant activation, par édition modifiée. Les pages déjà préparées sont réutilisées si leur source est identique. Un échec avant le remplacement du pointeur ne change pas la version servie. Le laboratoire de test emploie une partition UUID distincte et ne connaît aucune session owner. Les anciennes éditions du studio sont lues en compatibilité. Ne jamais publier des essais de laboratoire sur les 297 routes.

Le prototype isolated-media.ts utilise une partition remoteLabStore dédiée et vide. Ne pas la partager avec la projection de chapitres. Il compare un ensemble approuvé côté serveur à la liste des références, journalise chaque génération par empreinte et commute par ETag. Une absence de référence retire le droit et un veto conservé empêche sa réapparition automatique. Ne jamais accepter ces ensembles du navigateur. Les entrées du test sont les chemins de la projection approuvée avec des révisions synthétiques. Avant exploitation, alimenter les deux ensembles depuis le véritable écrivain authentifié, lier la décision à la version des octets et à celle de la source, puis vérifier la révocation au dernier moment. Aucune réutilisation d’un test comme autorisation de production.

## Studio de test et coffre • 29 décembre 2026

Les deux ressources MCP du Worker owner partagent les mêmes brouillons. Chaque jeton reste lié à une seule ressource. editorial:read permet la lecture de test et sandbox:draft ajoute uniquement la rédaction. La publication publique exige la session propriétaire, l’origine exacte, le jeton du formulaire et la bonne révision. Ne pas élargir les anciens consentements. Conserver les deux connecteurs existants.

Le préfixe owner-v1 contient des objets studio-* chiffrés. Une écriture prépare l’édition ou la couverture et l’historique avant de remplacer studio-active sous condition ETag. Ce pointeur contient les références privées et l’index filtré, il ne doit jamais être servi directement. Une collision peut laisser des objets orphelins privés. Ne pas les effacer. 50 essais maximum. Les pages anonymes ne montrent que les éditions approuvées ensemble, sans repli de langue. Retirer avant modification. La restauration revient en brouillon. Une couverture PNG ou JPEG conserve ses métadonnées. Les commentaires sont en attente par défaut, stockés avec les réactions par UUID. Un cookie identifie un navigateur, pas une personne. Limites de test, aucune protection anti-abus de production validée.

Exception au préfixe owner-v1 dans AUTH, /guard lit le manifeste approved-assets-v1/active et permet seulement de créer un veto permanent approved-assets-v1/revoked/<id chiffré> dans le bac. Ne jamais tester sur un média historique. Le Worker média exige toujours la révision source autorisée et refuse la diffusion si le manifeste change ou si le veto existe après déchiffrement. Ce mécanisme ne détecte pas automatiquement les retraits individuels effectués par le producteur historique. La transition exige des autorisations par média générées par l’écrivain exclusif avant tout abandon du verrou global.

Tests de régression avec Node 24, node workers/owner/studio.test.mjs et node scripts/veto.test.mjs. Déployer tous les modules owner sauf les fichiers de test, conserver les secrets et les bindings. Le contrôle owner-mobile avec OWNER_CHECK=vault-veto ne doit pas déployer le site dynamique.

## Séparation des identités et des visiteurs

workers/owner contient les modules JS déployés sur patrickroziel-owner. AUTH cible uniquement patrickroziel-staging-content, préfixe patrick-roziel/sandbox/owner-v1/. Préserver impérativement le secret EDITORIAL_CRYPTO_KEY propre à ce Worker lors de toute mise à jour et l’origine EDITORIAL_BASE_URL. Compatibilité nodejs_compat. Aucun accès aux clés de production. Les modules OAuth, crypto, config et github-setup sont adaptés du code TypeScript du dépôt. Synchroniser les futures corrections en conservant la restriction de portée et la liaison du grant à la ressource. Vérification du propriétaire GitHub, état de connexion à usage unique et PKCE, cookies de session sécurisés. Ne jamais afficher les clés ni les codes de retour. Contrôler les sessions et les marqueurs verified- via les seules métadonnées R2.

La console est une porte de connexion. Avant d’ajouter les outils éditoriaux, intégrer la validation des droits, le stockage conditionnel et les sauvegardes. Une identité réussie ne valide pas les écritures. Les réactions du laboratoire utilisent des cookies par visiteur et des empreintes distinctes par publication. Les clés lecteur et éditeur ne doivent jamais être envoyées au navigateur. Les variantes espagnoles sont générées au rendu à partir des éditions stockées éligibles, séparées des routes canoniques. Les requêtes lang=es sont résolues par le Worker de test pour Notes et Scope. Ne pas remplacer une édition manquante par une fausse traduction.

## Laboratoire éditorial distant du 28 décembre

Le Worker scripts/editorial-lab.mjs n'a qu'un binding R2 de préproduction. Chaque essai dispose d'un UUID sous patrick-roziel/sandbox/editorial-lab-v1/. Rôles techniques séparés READER et EDITOR. Les secrets ne figurent pas dans le dépôt. Conserver KEY lors des mises à jour. Le manifeste courant est activé avec précondition ETag et les objets historiques chiffrés restent en place. Le flux /edit utilise ses propres modules, un index et des réactions mono-visiteur. Le stockage /store est réservé au moteur EditorialService par remote-lab.ts. Ce sont deux scénarios distincts. Les couvertures de test A et B sont relues après vérification de l’URL, de la visibilité du chapitre et de l’ETag courant. Le catalogue refuse une révision décalée.

scripts/test-remote-chapter.ts compose le véritable service et la projection sur un document synthétique. Le déclencheur a été remis hors mode d’écriture de test. L’automatisme de projection est exercé par ce client et ne constitue pas encore un service de publication autonome. Aucun transfert de clé ou de données de production. Les interfaces publiques n'utilisent pas ces jetons. Voir docs/cloudflare-migration-status.md pour les vérifications et limites.

## Écritures de préproduction et révocation

Le module privé media/dependencies relie chaque chemin à ses modules sources, hors index dérivés. Son empreinte participe au même manifeste conditionnel que les textes et traductions. Il ne vaut jamais permission de lecture. L’accès exige un contrôle de visibilité sur la dernière source autorisée. En cas de doute, refuser. Le coffre actuel est lié à une révision fixe et devient indisponible si son ETag change. Aucune actualisation automatique de ce coffre n’est encore active. Ne pas utiliser les objets chiffrés de la projection privée comme source publique directe. Voir docs/cloudflare-migration-status.md et docs/cloudflare-cutover.md.

## 28 décembre 2026 — coffre actif en préproduction uniquement

Commit b4bb172, build 67366d9b-d88c-43dd-b943-ece73a840751 réussi, version b20f7e1c-fbbb-493d-8106-92387c8721d4. Import ponctuel 809b6d7c terminé (113 objets chiffrés et un manifeste). 435ab57 sépare capture et compilation. 3d4c01e a bloqué le déploiement à 286 routes. Conserver les URL source pendant le rendu, réécrire après rendu à longueur constante. Nouvelle compilation sans import, 332 objets vérifiés, 342 modules, 113 HEAD réussis avec déchiffrement et no-store, 297 routes. Trois tests Node réussis. Aucun nouveau déploiement Vercel observé depuis 9161e232.

Limite majeure de cette projection figée, toute modification de l’ETag du portfolio ou indisponibilité de son contrôle coupe les 113 médias. Ne jamais lever ce contrôle. Prochaine étape, produire une nouvelle génération complète autorisée à chaque publication, contrôler les retraits individuellement et commuter par écriture conditionnelle. Ne pas relancer capture-approved sur le manifeste actif. Vérifier les GET et affichages réels sur la nouvelle version avec Vercel bloqué côté navigateur, les cartes Lights et les quatre langues. Back-office, Editorial V2, modération et interactions non validés. Aucune bascule.

## État vérifié après déploiement

Cloudflare 082bb11c-1eb5-4329-9445-3d1216934b03, code bb443dbc7cdc7fae577f634939527ed90e07b781. Le rendu HTML des 297 URL provient de Next exécuté pendant le build, sans serveur Next par visite. Les données de départ du build proviennent toujours de l'API publique Vercel. Le site utilise encore des liens vers 113 identifiants /api/editorial/assets du domaine de production. Les objets sources sont chiffrés. Ne pas publier de copie déchiffrée permanente pour s'affranchir du contrôle de retrait. Prévoir un service de lecture avec validation de référence publique et contrôle de retrait avant chaque restitution. Les lecteurs PL du livre exploitent aussi des sources du dépôt. La présence d'un corps ES dans le JSON du sel ne garantit pas la sélection via ?lang=es. Les pages préconstruites n'ont pas de rendu spécifique aux paramètres de requête.

Le moteur de recherche conserve rankSearch du site. Les index publics FR (139 entrées) et EN (140) sont produits à la compilation et chargés par un Web Worker sur demande. Le témoin /baseline-lights est hébergé sur le même Worker. Comparer à /fr/lights via /measure-lights. Les compteurs de likes utilisent maintenant la même file par lots de 60 IDs au plus et 1800 caractères encodés. Les endpoints de réactions et de commentaires ne sont pas déployés sur le Worker. Ne pas ouvrir les écritures publiques avant les tests de modération, les contrôles d'origine et la validation de la persistance isolée.

# Préproduction Cloudflare du 28 décembre 2026

Le Worker patrickroziel-dynamic-sandbox est distinct du secours. wrangler.dynamic.jsonc est le seul fichier qui déclenche sa construction sur architecture/modular-shadow-v1. Le Worker fait deux lectures R2 par requête Lights. La première récupère le petit manifeste actif, la seconde envoie le corps sans le désérialiser. Les autres pages proviennent des assets. Ne pas déployer OpenNext sur ce nom tant que la préproduction sert aux tests.

## Contrôles de reprise

- Source publique normalisée, empreinte b4cf53e9290f6b236a74762ba3812ac02e57d2d8fff892c2e0a25db3a9d5f50e. Après modification éditoriale, une nouvelle empreinte est obligatoire. Ne jamais lever l'assertion de scripts/build-dynamic.mjs pour forcer une publication.
- Bucket privé patrickroziel-staging-content, préfixe patrick-roziel/sandbox/projection-v2/. Les objets sont nommés par leur empreinte SHA-256 du JSON exact. manifest-<empreinte source> contient revision et entries. Pour cette capture, écritures puis relectures via le connecteur Cloudflare. Pour reproduire le contrôle en S3 avec des identifiants de test uniquement, node --import tsx scripts/check-r2-shadow.ts /chemin/prive/public.json. Ne pas commiter les exports.
- lights-current ne contient que les chemins lights/{lang}/{index ou numéro}. Avant de remplacer un pointeur déjà présent, exiger un If-Match de son ETag ou une première création If-None-Match. Pour un retrait, couper immédiatement la diffusion de la version retirée, puis reconstruire toutes ses références. Aucune synchronisation automatique entre la capture publique et une nouvelle révision éditoriale n'est active.
- L'adaptateur src/lib/server/shadow-publish.ts écrit uniquement des objets chiffrés sous un autre préfixe et conserve le pointeur précédent en cas d'échec. Ne pas donner les clés de ce bac à un Worker public. Les tests de préproduction publique n'exercent pas les sauvegardes réelles. Toute évolution doit préserver les sauvegardes avant écriture, les conflits ETag, writeSeq et les traductions. L'invalidation du cache historique reste nécessaire tant qu'il sert le site.
- Contrôler node --test tests/dynamic-worker.test.mjs tests/modular-shadow.test.mjs puis npm run test:editorial. Le script de mesure utilise des cadres Chrome, pas un appareil physique. Les liens ordinaires entre pages passent par une navigation complète. Les URL en paramètres, la recherche, les commentaires et les likes nécessitent une validation distincte.

# Projection v2 en préproduction

scripts/modular-v2.ts utilise collectLightCards et getL du site. La déduplication, les références croisées, les vignettes, l'ordre et les liens suivent ce sélecteur. L'édition garde le flux complet pour les commandes d'intégration dans un article. Les vues publiques peuvent lire lights/{lang}/index et les pages numérotées à partir de zéro. Ne jamais rendre publics common, work, lights/own, meta, les manifestes, les anciennes versions ni un chemin R2 arbitraire.

Exécuter node --import tsx scripts/check-modular.ts /chemin/prive/public.json avec uniquement le champ data déjà filtré de l'API publique. Le second argument facultatif est un fichier privé de transfert temporaire hors dépôt. La comparaison stricte s'arrête si une propriété, un UUID, une traduction, un média ou l'ordre diffère. L'égalité des cartes avec le sélecteur existant ne signifie pas que chaque média du site appartient au fil. Les textes manquants conservent les replis du sélecteur. Les objets sont adressés par empreinte. Les quatre vues ne copient aucun binaire.

# Projection modulaire v1

Branche architecture/modular-shadow-v1. Expérience hors trafic. Ne jamais servir ces objets directement. Aucun binding ni secret ajouté. Exécuter node --test tests/modular-shadow.test.mjs. Le module scripts/modular-shadow.mjs accepte exclusivement une copie publique déjà filtrée et un bucket privé de test. Ne jamais passer le document chiffré déchiffré brut.

## Contrat

Le stockage éditorial chiffré reste maître. Une fois la sauvegarde conditionnelle réussie, la future intégration commune aux deux connecteurs et au back-office devra projeter la révision confirmée. Dédupliquer les tâches par révision et rejouer les erreurs. Aucun changement de l'autosave dans cette étape.

project sépare notes et air (Scope), index sans corps et éditions par UUID et langue, sans traduction de repli. Les références R2 provenant des couvertures, médias intégrés simples, projets, présentations, showreel et Lights alimentent des pages de 24 références sans copier les fichiers. Même URL, origines distinctes conservées. Les changements et retraits recalculent les dépendances. Les médias intégrés depuis Lights restent dans la source.

publish prépare des objets immuables par contenu sous patrick-roziel/sandbox/modular-v1/, saute les objets inchangés, archive le manifeste puis remplace current sous condition ETag. Une course perdue ou une panne laisse la version gagnante lisible. read consulte current puis un seul objet. Pour restaurer, revalider la visibilité actuelle puis republier la source restaurée avec une révision supérieure. Ne jamais exposer les clés historiques. Bloquer les lectures obsolètes en cas de retrait avant activation publique.

## Avant intégration

- Tester sur patrickroziel-staging-content uniquement, par lots limités pour respecter les plafonds Workers. Aucun test R2 distant encore. Fractionner current par rubrique puis par préfixe UUID pour borner les lectures.
- Comparer chaque résultat aux sélecteurs existants, notamment carrousels, embeds, médias externes, miniatures, dates, visibilité, chapitres, notes, traductions et URL calculées. Les 55 références détectées sont partielles. Ne pas remplacer Lights avant parité.
- Ajouter configuration et Work par liste blanche, collections Scope, recherche et SEO. Garder droits, brouillons, sauvegardes et sessions privés. Charger commentaires et likes séparément.
- Brancher d'abord une lecture comparative sans modifier le rendu. Tester retraits, invalidation ciblée, conflit, sauvegarde à la fermeture puis performances mobile et tablette avant activation progressive. Préserver la PR 94 et le chemin historique.
