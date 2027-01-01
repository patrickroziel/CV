# Lecteur v1 · candidat du 1er janvier 2027

Référence visuelle Servant a4c26d00-73ba-4a63-8cfe-202612120109. Cas de régression Scandal 9fecf3cd-11e1-40d7-9a37-1405def250ba révision 20.
Base du lecteur a69f3f9c1828c4927462d24814446dcdafcadb44. La branche de migration 19f08a8 conserve les composants historiques. Les modules actifs de continuity et owner proviennent de Cloudflare et ne sont pas inclus dans Git.

## Contrat

Après filtrage par rich.mjs, les H2 reçoivent air-part-title. Les H3 restent secondaires. article-parts.ts calcule les ancres et les numéros. public-rich-text.ts construit les badges. ArticlePartNav assure sommaire et bandeau. AirArticle lit articleSubtitle, EntryReader et BookReader lisent subtitle. La catégorie Livre reste déterminante. Ne pas injecter de numéro ni de classes dans les textes source.

Le fragment de lecture contient readerBody avec marqueurs [[NOTE:id]] et [[MEDIA:id]], readerNotes avec id, body et sourceUrl facultative, readerMedia avec id, type, url ou body, titre title et format rich facultatifs. Conserver les liens et médias autorisés uniquement. Aucune invention de contenu. Les éditions partagent ordre des niveaux et identifiants. Le routage, les cartes et les langues restent gérés par le catalogue et les adaptateurs existants. Un fragment de version antérieure doit être régénéré lors de la prochaine diffusion. Les captures historiques restent séparées.

## Reproduction hors production

Dans un répertoire privé vide, avec D pointant sur ce dossier et SOURCE sur les deux répertoires owner et continuity extraits des sauvegardes multipart du 1er janvier, exécuter avec Node 24, Python et Playwright Chromium.

    python "$D/build.py" "$SOURCE" candidate
    python "$D/fixtures.py"
    node "$D/replay.mjs" candidate
    CHROME=/chemin/absolu/chromium python "$D/check.py"

Le générateur refuse les correspondances ambiguës et une sortie existante. Les contrôles dépendent des chemins, du format Flight et des révisions de ces témoins. Le navigateur bloque les appels externes et rejoue les ressources locales. Les mesures de visibilité, de dimensions et de débordement complètent les captures. Les témoins historiques sont rejoués sans réécriture. La simulation de Scandal réinjecte la publication dans original-reader au sein du HTML public. Elle ne simule pas une transaction R2.

Avant toute diffusion, comparer à nouveau les Workers actifs, sauvegarder R2, tester les deux candidats ensemble en préproduction distante, les appels sociaux sur données isolées, les cartes, le mode sans JS, les variantes Safari et les éditions historiques modifiées. Brancher la vérification visuelle au déploiement. Aucun déploiement automatique dans ce dossier.

## Préproduction isolée · 1er janvier 2027

[Accès au lecteur](https://patrickroziel-lecteur-v1.patrickroziel.workers.dev/). Le Worker de démonstration a une seule liaison R2 privée dédiée. Il sert une copie de 11 éditions publiques, sans accès aux services de production. Les likes et commentaires ne circulent pas entre les deux environnements. Toutes les destinations du site ne sont pas incluses. Le code de publication V2 actif reste inchangé.

Les fichiers lab/catalog.json et lab/routes.json décrivent 63 ressources avec leur empreinte SHA-256 et leur type MIME. Les pages historiques conservent leurs données Flight. Lors d’un changement de domaine, recalculer la longueur UTF-8 des segments T et conserver les références internes par UUID sous forme de chemins relatifs. Les composants Servant reconnaissent leurs identifiants natifs spécifiques. Aucun diagramme n’est fabriqué pour une publication sans données correspondantes.

La commande suivante remplace la génération directe pour le candidat. SOURCE contient les deux sauvegardes des Workers et les témoins locaux décrits plus haut. VERIFIED contient les ressources téléchargées en suivant lab/routes.json, nommées d’après ses valeurs. La commande refuse de produire le répertoire final en cas d'échec. Elle ne modifie aucun Worker.

    CHROME=/chemin/absolu/chromium python gate-build.py "$SOURCE" "$VERIFIED" candidate

Contrôles effectués sur 375, 768 et 1280 pixels. Les 24 scénarios de projection et les 33 scénarios de lecture ont réussi. Un fichier Scandal français volontairement altéré a été rejeté. Les quatre drapeaux ont été testés sur le domaine de préproduction. WebKitGTK 2.54 a été testé à 375 pixels. Vérification Safari physique et partage natif encore nécessaires. Le rendu historique signale une divergence React 418 récupérable sur certaines pages. Aucun contrôle obligatoire des autres chemins de déploiement n’est installé sur GitHub ou Cloudflare.

## Récupération privée

Inventaire initial de 4 725 objets, 1 828 730 164 octets. Indices 0 médias (2 885 objets, six pages), 1 cache (78 objets, une page), 2 contenu (1 762 objets, quatre pages). Le stockage de sauvegarde est privé et distinct du laboratoire. Le rapprochement final des clés, tailles, ETag et métadonnées HTTP et personnalisées a réussi. Une copie de contrôle par espace a été relue avec vérification SHA-256. La récupération complète de l’application n’a pas été exécutée.

Utiliser restore.mjs dans un traitement privé, avec un espace de destination vide par indice. Lire les pages manifest/indice/page depuis zéro, parcourir rows et appeler restoreObject pour chaque position. Comparer les inventaires et contrôler les références applicatives avant tout raccordement. Les dates initiales figurent dans les manifestes, les versions internes R2 des objets restaurés seront nouvelles. Les clés de chiffrement applicatives doivent rester disponibles séparément. Ne jamais connecter le coffre au lecteur public.

## Contrôle du lecteur historique

Les 19 éditions de six articles dans la préproduction isolée comprennent les deux nouvelles Notes multilingues. Les contrôles de lecture vérifient 57 cas sur trois largeurs. Le test parity.py fournit à AirArticle les mêmes données Scandal et les mêmes choix de langue dans les deux pages. Il compare les pixels de la colonne centrale à l’ouverture et dans la première section, hors navigation latérale et barre fixe du bas. Les différences de contenu ne sont pas des motifs pour recréer les styles.

Le contrôle GitHub signale une modification des sept sources historiques. Avant de mettre à jour historical.sha256, rejouer gate-build.py avec les ressources candidates et comparer les résultats aux références. Les tests de navigateur nécessitent les sauvegardes privées et restent dans la génération du candidat. Le workflow GitHub seul ne teste pas les Workers actifs. Les changements apportés aux instructions MCP et au traitement du texte prennent effet lors du déploiement du Worker propriétaire après préproduction.
