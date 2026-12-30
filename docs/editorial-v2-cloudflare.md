# Editorial V2 Cloudflare • préproduction du 30 décembre 2026

Le serveur de test est patrickroziel-owner, version e3bbaac3-4a2a-4037-9655-79fbe8ffb5f1. L'adresse MCP personnelle est https://patrickroziel-owner.patrickroziel.workers.dev/api/editorial/v2/mcp. L'ancien endpoint /api/editorial/mcp et les applications existantes restent disponibles. Conserver une seule application V2 à terme, après validation explicite.

## Raccordement personnel

Dans [ChatGPT Plugins](https://chatgpt.com/plugins), ouvrir Editorial V2 CF test et lancer Refresh / Actualiser si cette commande est proposée. Conserver les autres connexions. Dans une nouvelle conversation vérifier la présence de editorial_prepare, editorial_commit, editorial_verify et source_preview sur cette application. Aucune clé Vercel nécessaire. Si le catalogue reste limité à quatre outils, ne pas annoncer que l'intégration personnelle est terminée.

## Parcours d'une publication

1. Vérifier la section (notes, scope ou lights) et la version par editorial_list et editorial_get. Pour une nouvelle publication, envoyer editorial_prepare avec revision 0, lang fr, section et changes contenant au minimum title et body. Le slug est dérivé du titre si absent. Les traductions et les corrections restent des brouillons.
2. Relire le contenu et utiliser editorial_commit avec le proposalId et le contentSha256 exacts dans les 30 minutes. Ceci crée un brouillon privé. Un conflit de révision exige une nouvelle lecture. Le stockage chiffré du studio conserve l'état précédent avant la mise à jour conditionnelle du pointeur studio-active.
3. Demander editorial_verify. Patrick ouvre son lien studio et valide personnellement la version française enregistrée. Ce bouton ne valide pas les modifications encore non enregistrées. Toute modification française implique de renouveler l'accord. Les outils MCP ne peuvent ni donner cet accord ni publier directement.
4. Préparer et enregistrer les versions intégrales en anglais, polonais et espagnol, chacune avec la révision courante. Préserver les marqueurs NOTE et MEDIA, les identifiants, les sources et les liens. Traduire les sous-titres, légendes, renvois et notes. La validation structurelle ne garantit pas la qualité ou l'exhaustivité linguistique. Relire les quatre éditions dans le studio.
5. Le bouton de publication explicite actualise les pages de /preview et son index. Vérifier les quatre liens et la couverture. La production publique n'est jamais modifiée par ce parcours. Les pages sont immuables par révision, les fragments inchangés sont réutilisés. Retrait et révocation des couvertures restent réservés au propriétaire. editorial_prepare_restore prépare le retour au brouillon immédiatement précédent, puis editorial_commit l'enregistre sans publication.

## Médias et visibilité

Les 19 nouvelles commandes utilisent des contrats propres à Cloudflare. Les schémas sont dans workers/owner/v2.mjs. Les 10 outils antérieurs de workers/owner/workspace.mjs restent disponibles. Le catalogue complet requiert les portées editorial:read et sandbox:draft. La lecture seule limite le catalogue V2 à 12 outils.

- editorial_prepare_upload, editorial_import_file et editorial_complete_upload traitent une couverture privée PNG ou JPEG de 1 500 000 octets au maximum. Blocs base64 de 300 000 octets bruts au plus, vérification de taille, empreinte et signature de format. Pas de conversion d'image ni de nettoyage EXIF automatique. Les métadonnées privées doivent être retirées avant le dépôt. Le délai des propositions et envois invalide leur utilisation, sans effacement automatique des objets chiffrés.
- editorial_import_url prépare une référence autorisée et editorial_link_preview un lien avec libellé fourni. Aucun téléchargement d'URL arbitraire. editorial_update_media et editorial_remove_inline_media traitent une référence à la fois. editorial_set_cover_video et editorial_set_video_poster s'appuient sur les médias déjà hébergés. Une correction de contenu passe par une préparation puis un enregistrement avant revalidation.
- editorial_light_quote prépare une citation. editorial_list_lights associe l'index isolé et les cartes de la projection R2. editorial_verify_light contrôle la présence logique dans l'index de test. editorial_get_media retourne les références.
- Les 101 publications figées peuvent être consultées et copiées dans l'espace privé par source_draft, puis corrigées sous contrôle de structure. Utiliser source_read en cas de besoin de la source originale, même après copie. La publication riche des copies historiques reste bloquée. Ne pas aplatir un chapitre pour éviter ce blocage.

## Tests et limites

Node 24, depuis le dépôt, exécuter node workers/owner/studio.test.mjs, node workers/owner/library.test.mjs et node workers/owner/rich.test.mjs. Le test distant Cloudflare Code Mode a utilisé le code métier et la projection R2 réelle avec données synthétiques dans un préfixe probe distinct. Les adaptateurs d'identité, de stockage logique, de contrôle de concurrence et d'empreinte de proposition sont simulés. Les lectures des modules d'origine vérifient leur SHA-256. Résultats obtenus, huit titres correspondant à chapitre, 118 cartes Lights en français, 24 cartes sur un lot traversant deux pages, quatre fragments avec notes, puis retrait et absence de révision publiée. Aucun test de vérification des clés historiques n’a été exécuté.

La parité avec l'ancien connecteur n'est pas établie. Restent notamment la validation des nouvelles commandes par le compte personnel, les gros fichiers, les traductions et les dépendances des sources historiques, les modifications de couverture du livre sur le site principal, les URL et le rendu public exact, la révocation individuelle des médias historiques et le passage à un seul écrivain public. Ne pas ouvrir les écritures publiques ni désinstaller les autres applications sans validation.
