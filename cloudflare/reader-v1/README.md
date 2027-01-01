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
