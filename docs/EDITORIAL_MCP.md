# Connecteur éditorial — préparation et exploitation

État : le code compatible a été déployé et les deux documents actifs de production ont été chiffrés après une sauvegarde initiale vérifiée, puis une seconde sauvegarde à la coupure. La projection publique est identique et aucun texte, UUID ou média existant n'a été modifié. **Le connecteur reste désactivé jusqu'au test OAuth dans le compte ChatGPT du propriétaire.** Le chapitre 1 attend toujours sa version intégrale validée.

## Architecture et périmètre

Le serveur MCP distant est intégré à Next.js, à `/api/editorial/mcp`, en HTTP Streamable sans sessions mémoire. Il réutilise R2 et Vercel. Aucun service supplémentaire ni appel à une API de génération payante n'est nécessaire. La consommation habituelle R2/Vercel reste soumise aux quotas des comptes existants.

L’adresse historique `https://patrickroziel.com/api/editorial/mcp` annonce dix-neuf outils en une seule réponse, sans page suivante. ChatGPT peut garder le catalogue de la première installation. Editorial V2 est un second point d’entrée, `https://patrickroziel.com/api/editorial/v2/mcp`, avec la même base, la même authentification et les mêmes sauvegardes. Son nom annoncé est `Editorial V2`, version `2.2.0`. Aucune donnée n’est copiée. Le paramètre `file` de `editorial_import_file` est l’objet fichier lui-même, pas une référence `$ref` : `download_url` et `file_id` sont obligatoires, `mime_type` et `file_name` sont déclarés sans être obligatoires. `_meta["openai/fileParams"]` vaut `["file"]`.

OAuth 2.1 utilise la connexion GitHub du back-office, réservée à l'ID stable `307225840`, puis un consentement propre au connecteur. Les jetons GitHub ne sont jamais transmis à ChatGPT. Les jetons éditoriaux opaques expirent au bout de 15 minutes ; les refresh tokens sont renouvelés à chaque usage, pendant 30 jours maximum, avec révocation de la connexion en cas de réutilisation détectée. Les codes sont à usage unique, avec PKCE S256, URI de retour exacte, état, émetteur et audience contrôlés.

Les seuls objets modifiables par les outils sont les publications de `socialPosts` dans Notes et Scope et les nouveaux fichiers éditoriaux. Pas de suppression. Les données Work, Lights, profil, commentaires et likes sont exclues des outils. Les réactions restent dans leur document existant, jamais réécrit par le connecteur.

| Outil | Usage |
| --- | --- |
| `editorial_list` | Recherche et liste, brouillons compris |
| `editorial_get` | Publication complète, médias et empreinte de version |
| `editorial_prepare` | Validation et plan, sans publication. `removeInlineMedia` et `replaceInlineMedia` sont facultatifs et valent `[]` s’ils sont absents. |
| `editorial_import_url` | Import d’une photographie par une seule URL HTTPS. La réponse contient `cover` pour la couverture. |
| `editorial_update_media` | Remplacement ciblé d’un encadré ou d’une infographie. |
| `editorial_remove_inline_media` | Suppression ciblée. `removeInlineMedia` est un tableau de chaînes, à la racine, jamais `null`. |
| `editorial_commit` | Sauvegarde, écriture conditionnelle, puis vérification automatique |
| `editorial_verify` | Vérification R2, API publique, empreinte de la page et fichiers R2 |
| `editorial_prepare_restore` | Plan de restauration d'une seule publication |
| `editorial_prepare_upload` | Envoi direct PUT d'un nouveau fichier R2, URL valable 5 minutes |
| `editorial_complete_upload` | Validation du fichier et obtention de son URL publique |
| `editorial_import_file` | Pièce jointe ChatGPT. `file` est un objet en ligne : `download_url` et `file_id` obligatoires, `mime_type` et `file_name` déclarés mais facultatifs. `_meta["openai/fileParams"]` vaut `["file"]`. Un `file_…` seul est converti, puis refusé clairement : il ne contient pas les octets. Une photographie ou un PDF reste privé. Un MP4 ou WebM de 12 Mo maximum, dont l’en-tête est reconnu, est copié sur `media.patrickroziel.com` et la réponse contient `coverVideoUrl`. |
| `editorial_import_url` | Image HTTPS. Sept chaînes obligatoires : `url`, `name`, `mime`, `alt`, `caption`, `credit`, `license`. Chaîne vide si inconnu. |
| `editorial_get_media` | Retrouve un média par UUID après expiration de la session d’envoi. Lecture seule. |
| `editorial_list_lights` | Recherche des publications Lights. `query` est obligatoire, vide pour tout voir. |
| `editorial_light_quote` | Citation Lights. Champs obligatoires, simples, sans format : `quote`, `author`, `source`, `sourceUrl`, plus `operation`, `id`, `status`. |
| `editorial_verify_light` | Relit la citation enregistrée et confirme `verified`. |
| `editorial_set_video_poster` | Miniature d’une vidéo : `posterUrl`, sans modifier le texte ni les autres médias. |
| `editorial_set_cover_video` | Couverture animée. Quatre chaînes obligatoires : `id`, `expectedVersion`, `coverVideoUrl`, `coverVideoName`. Une URL vide retire la vidéo. La photographie fixe n’est pas modifiée. Puis `editorial_commit`. |
| `editorial_link_preview` | Métadonnées Open Graph ou page fantôme, puis HTML canonique de carte de prévisualisation |

Pour une carte de lien : appeler `editorial_link_preview` avec l’URL HTTPS. La réponse contient `html`, à coller tel quel dans `description`, ainsi que le média, le titre, la description et l’image. Plusieurs cartes peuvent figurer dans le même article. L’image distante est copiée sur Cloudflare R2 quand son téléchargement est sûr ; sinon la carte s’affiche sans image. Les pages `/g/` publiées deviennent des cartes `ghost-link-card`. Le validateur accepte uniquement cette structure, déjà utilisée par le back-office, et refuse les scripts, les événements et les URL non HTTPS.

Pour une illustration, une infographie ou une image générée : appeler `editorial_import_url` avec l’URL HTTPS. Le serveur refuse les hôtes non autorisés, les adresses privées, les redirections hors allowlist et les fichiers qui ne sont pas JPEG, PNG, WebP, AVIF ou GIF. La limite de cet import est 25 Mo, afin de protéger le quota CPU ; les pièces jointes vidéo ou PDF restent sur `editorial_import_file`, jusqu’à 100 Mo. La réponse contient `url`, `inline`, `marker` et `cover`. Copier `inline` dans `inlineMedia` et `marker` dans le HTML, ou `cover` pour la couverture. `alt`, `caption`, `credit` et `license` sont facultatifs et affichés avec l’image. Ne jamais intégrer l’URL source. Les hôtes supplémentaires se déclarent dans `EDITORIAL_IMPORT_HOSTS`, séparés par des virgules, sans ouvrir l’accès aux adresses privées. Une même image est réimportée sans second fichier.

Les pièces jointes vidéo et PDF passent par `editorial_import_file`. Le serveur reçoit une URL de téléchargement temporaire fournie par ChatGPT, contrôle son origine, refuse les redirections vers d'autres hôtes, limite la taille à 100 Mo et chiffre le fichier avant de l'écrire sur R2. L'URL du site ne sert le fichier que si une publication publique le référence, ou si le propriétaire est authentifié. Un brouillon ou un corps WIP ne rend pas ses pièces jointes publiques. Exception : un MP4 ou un WebM de 12 Mo maximum, dont l’en-tête correspond, est écrit en clair sur le domaine public déjà utilisé par les couvertures, `media.patrickroziel.com`. L’adresse est imprévisible et n’est reliée à aucune publication tant que `editorial_set_cover_video` puis `editorial_commit` ne l’enregistrent pas. La photographie fixe reste inchangée. Une vidéo plus lourde, ou un fichier qui n’est pas une vidéo de couverture, reste chiffrée et privée. Les couvertures volontairement affichées dans un teaser restent publiques. Les images importées par `editorial_import_url` sont publiques dès l’enregistrement, comme les couvertures déjà présentes sur media.patrickroziel.com. Les réponses de fichiers privés sont `no-store` et les vidéos supportent les plages d'octets. L'ancien envoi direct vers le bucket est refusé en production ; il reste réservé aux tests isolés. Aucune clé de chiffrement n'est transmise à ChatGPT ou au navigateur.

## Correspondance avec les champs existants

| Fonction éditoriale | Champ existant |
| --- | --- |
| Notes | `universe: notes`, URL `/notes/<id>` |
| Scope | `universe: air`, URL historique `/air/<id>` conservée |
| Titre | `title` |
| Sous-titre Notes | `subtitle` |
| Sous-titre Scope | `articleSubtitle`, jamais le nom de la série |
| Série Scope | `subtitle`, affiché sur la couverture, jamais à la place du sous-titre |
| Parties | `h2.air-part-title` |
| Sous-parties | `h3` |
| Numéro d'épisode Scope | `episode` |
| Chapitre de livre | `category: Livre`, titre et sous-titre conservés |
| Ordre des chapitres | `chapterOrder` ; distinct du numéro imprimé dans le titre |
| Catégorie et tags | `category`, `tags` |
| Texte et traductions | `description`, locale par locale |
| Couverture | `bookCoverUrl`, `bookCoverName`, `coverSource` |
| Vidéo principale ou historique | `featuredEmbed`, `youtubeUrl` |
| Images, vidéos, carrousels, extraits | `inlineMedia` et marqueurs `[[MEDIA:<id>]]` |
| PDF et fichiers | `bookPdfUrl`, `bookPdfName`, `fileUrl`, `fileKind`, `fileName` |
| Brouillon | `visible: false` |
| Work in progress | `visible: true`, `contentHidden: true` ; corps et médias intégrés exclus des réponses publiques |
| Publication intégrale | `visible: true`, `contentHidden: false` |

Le HTML existant des paragraphes, intertitres, gras, italique, listes, espacement et liens est accepté selon une liste explicite. Le serveur compare la structure et les textes avec un assainisseur, mais enregistre les **octets originaux** acceptés. Il refuse un HTML qui perdrait des éléments ou demanderait une correction. Il ne réécrit, ne traduit et ne raccourcit aucun texte. Les propriétés absentes d'une mise à jour et les locales absentes sont conservées. Les polices et CSS du site restent inchangées. La seule addition aux pages publiques est une empreinte non visuelle de la version rendue.

## Anti-doublons, concurrence et sauvegardes

- Une mise à jour exige un UUID existant et l'empreinte obtenue lors de la lecture. Un UUID inconnu ne déclenche jamais de création.
- Une création exige un UUID stable choisi une seule fois. Un ID, un titre/sous-titre normalisé ou un corps déjà présent est refusé, brouillons compris. En cas d'ambiguïté éditoriale, lire le résultat existant ; ne pas contourner le refus en inventant un autre titre.
- Les URL et UUID restent immuables. Les médias existants et leurs marqueurs ne peuvent pas être supprimés par omission ; les nouvelles intégrations sont ajoutées.
- Le plan expire après une heure. Le commit exige son empreinte de texte et un `requestId` stable. Le reçu et la modification sont enregistrés dans le même objet R2. Une réponse réseau perdue peut donc être relancée avec le même `requestId`, sans répéter la modification.
- Tous les écrivains du document, y compris le back-office, utilisent maintenant les ETag et `If-Match`/`If-None-Match`. Un conflit renvoie 409. Une erreur R2 n'autorise jamais une écriture à partir du snapshot de secours.
- Avant chaque commit, une sauvegarde immuable contient la version précédente et le document complet. Si sa création échoue, l'écriture est refusée. La restauration habituelle ne remplace que la publication ciblée ; elle est elle-même sauvegardée et protégée contre les conflits.
- Sauvegardes, plans, codes et jetons sont chiffrés en AES-256-GCM avec contexte du nom d'objet. Le document actif est chiffré lors de sa prochaine sauvegarde si la clé est configurée. Les objets déjà en clair restent lisibles pour la transition.
- Les sauvegardes ne sont pas automatiquement supprimées. Leur rétention et une éventuelle copie de secours hors R2 se définissent séparément. **Conserver la clé de chiffrement dans un gestionnaire de secrets** : elle est nécessaire aux restaurations et aux déploiements précédents qui lisent le document chiffré. Ne pas supprimer ni remplacer cette clé comme une simple rotation de jeton.

### Point de sécurité constaté sur l'installation actuelle

Le filtrage de l'API seule ne protège pas les brouillons si le document brut reste lisible sur un domaine de médias. Cette exposition a été corrigée pour le contenu et les réactions : les réponses brutes ne contiennent désormais que l'enveloppe AES-GCM, tandis que l'API publique conserve sa projection filtrée. La vérification a porté sur les URL directes sans authentification et sur l'égalité des données publiques avant/après. Lors de cette intervention, 18 publications étaient marquées publiées, sans brouillon ni WIP ; leurs filtres de confidentialité sont également testés avec des cas fictifs isolés.

## Configuration

Variables serveur uniquement ; jamais de préfixe `NEXT_PUBLIC_` :

| Variable | Production | Preview isolé |
| --- | --- | --- |
| `EDITORIAL_MCP_ENABLED` | `false` jusqu'à validation du compte, puis `true` | `true` pour tester la découverte et les refus |
| `EDITORIAL_WRITES_ENABLED` | `false` jusqu'à validation complète | `false` sur l'API publique de Preview |
| `EDITORIAL_BASE_URL` | `https://patrickroziel.com` | Omettre : origine exacte issue de `VERCEL_URL` |
| `EDITORIAL_CRYPTO_KEY` | Clé indépendante de 32 octets aléatoires en base64, sensible | Autre clé indépendante, sensible |
| `R2_STORE_PREFIX` | `patrick-roziel/stores` | `patrick-roziel/sandbox/<nom-unique>` obligatoire |
| `EDITORIAL_OAUTH_REDIRECT_URIS` | Tableau JSON d'URI exactes affichées par ChatGPT | URI exacte de la connexion de test |

Le back-office doit aussi posséder `BACKOFFICE_SLUG`, `BACKOFFICE_BASE_URL`, `BACKOFFICE_SESSION_SECRET`, `GITHUB_OAUTH_CLIENT_ID` et `GITHUB_OAUTH_CLIENT_SECRET` selon `BACKOFFICE_CLOUD.md`. Les trois premières ont été préparées en production ; la création de l'application OAuth GitHub et le consentement du propriétaire restent nécessaires pour fournir les deux dernières. Le scope GitHub `repo` n'est pas demandé.

Le callback GitHub doit correspondre exactement à `BACKOFFICE_BASE_URL/api/backoffice/callback`. L'adresse de retour MCP est une autre adresse : recopier celle affichée dans l'interface de connexion ChatGPT dans l'allowlist éditoriale. Aucune wildcard ni redirection vers un domaine tiers n'est autorisée. La découverte annonce un client public (`token_endpoint_auth_method: none`) avec PKCE S256 et enregistrement dynamique plafonné à 20 clients par jour.

Ne jamais récupérer les clés R2 de production pour les afficher ou les transmettre dans une conversation. Les tests Vercel utilisent les variables serveur existantes sans les exporter.

## Tests et préproduction

```sh
npm ci
npm run test:editorial
npx tsc --noEmit
npm run build
```

Le test de stockage réel s'exécute **uniquement dans Vercel Preview**, après configuration de son préfixe isolé et de sa clé dédiée :

```sh
node --conditions=react-server --import tsx scripts/test-editorial-preview.ts
```

Ce test initialise un nouvel espace avec la seule réponse déjà publique de `/api/portfolio`, crée un brouillon fictif, le passe en WIP, contrôle une relance idempotente, lit la sauvegarde brute chiffrée, restaure le brouillon et compare toutes les vraies publications avec leurs copies initiales. Il teste aussi un envoi de fichier signé et le refus 412 d'un remplacement de ce fichier. L'autorisation d'envoi est activée uniquement dans le processus du test ; elle reste désactivée sur l'API déployée. Il ne copie aucun brouillon privé, aucune réaction, aucun jeton et aucune clé. La modification du contenu réel de production n'est jamais un test de configuration.

L'audit npm des dépendances de production signale 6 entrées déjà présentes sur `main` (5 high, 1 moderate), dans la chaîne OpenNext/Cloudflare, glob/minimatch et undici. L'ajout du MCP n'ajoute aucune nouvelle entrée à cet audit. Leur résolution doit faire l'objet d'une mise à jour distincte, avec validation du chemin Cloudflare existant ; ce travail ne remplace pas silencieusement la pile d'hébergement.

Vérifier aussi à distance : initialisation et liste d'outils anonymes ; refus 401 des lectures et écritures privées sans OAuth ; refus d'un faux jeton et d'une origine tierce ; découverte de l'émetteur et de la ressource. La protection d'accès Vercel des Previews peut empêcher ChatGPT de scanner une URL : une URL protégée ne prouve pas une incompatibilité MCP. Ne pas désactiver cette protection sans décision explicite.

## Compatibilité et connexion ChatGPT

La présence de GitHub et Vercel parmi les outils de ChatGPT n'installe pas ce serveur éditorial. La documentation officielle décrit l'ajout depuis Plugins → Add custom MCP server, avec l'URL HTTPS, OAuth et l'examen des outils. Les restrictions de compte, de plan et d'espace de travail restent applicables. Les documents officiels consultés ne suffisent pas à attester l'accès en écriture du compte personnel : le test dans **ce compte** est obligatoire. Le navigateur de travail consulté n'était pas connecté.

1. Se connecter au compte ChatGPT réellement utilisé et vérifier que l'option d'ajout d'un serveur MCP permet les outils d'écriture.
2. Ajouter l'URL du serveur de test ; récupérer son URI OAuth exacte et actualiser l'allowlist si nécessaire.
3. Configurer le login GitHub propriétaire dans le même environnement, puis valider le consentement. Aucun accès à un dépôt privé n'est demandé par ce login.
4. Scanner les outils, lire une publication existante, vérifier le refus d'écriture lorsque l'interrupteur d'écriture est désactivé.
5. Effectuer un cycle brouillon → publication → vérification → restauration sur une publication fictive dans l'espace R2 isolé, avec les outils réellement appelés par ChatGPT. Un test local ou un scan seul ne remplace pas cette étape.

Sources officielles :
- https://developers.openai.com/api/docs/guides/custom-mcp-server
- https://developers.openai.com/plugins/build/auth
- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- https://developers.cloudflare.com/r2/api/s3/api/ (conditions R2 atomiques)

## Déploiement et retour arrière

1. Valider la branche, son commit et le projet Vercel `patrick.roziel` dans l'équipe `patrick-roziel`. Garder le Preview dans son espace R2 isolé.
2. Terminer le test OAuth et la vérification des capacités de ce compte ChatGPT. Configurer la connexion propriétaire et le chiffrement sans jamais exposer les valeurs.
3. Préparer un déploiement de production sans affecter le domaine. Conserver les écritures MCP désactivées. Exporter une sauvegarde chiffrée du document actif avant la transition de stockage.
4. Mettre en place et vérifier le chiffrement du document actif et l'invalidation des anciennes copies publiques, puis vérifier lecture publique, back-office, médias et confidentialité des brouillons.
5. Valider et promouvoir le commit testé ; connecter ChatGPT au domaine définitif, vérifier le scan et l'authentification, puis activer les écritures éditoriales seulement après le test du compte. Aucune fusion automatique n'est configurée.
6. En cas de problème, désactiver `EDITORIAL_WRITES_ENABLED`, révoquer la connexion OAuth et utiliser la restauration ciblée si l'erreur est éditoriale. Un rollback applicatif ne restaure pas R2. **Ne pas revenir à une ancienne application incapable de lire les documents chiffrés.** Un éventuel retour au stockage en clair exige une migration contrôlée et la protection de l'accès direct au bucket ; ne jamais le faire comme simple rollback.

## Premier test réel : chapitre 1

Publication ciblée : `/notes/bd82da90-a940-4a0b-ae6e-9203b124b6fd`. Le titre enregistré est « Chapitre 1 » et son sous-titre « Avec quoi commence-t-on dans la vie ? ». L'ordre actuel est `4` : ne pas le remplacer automatiquement par `1`.

Lire la publication actuelle avec `editorial_get`. Ne fournir dans `changes` que le texte validé à remplacer, ainsi que les seules métadonnées explicitement demandées. Conserver la couverture, les références de médias et notamment le marqueur `[[MEDIA:media_56da7c4b9730468f98aea2803bc76bff]]` de la vidéo d'Alicia Keys. Les likes et commentaires restent rattachés au même UUID.

**La dernière version intégrale validée de la conversation « Publier article » / projet Website n'a pas été retrouvée. Demander ce texte au propriétaire avant toute modification du chapitre.** Ni la version publique actuelle, ni un résumé de mémoire, ni une reconstruction ne constituent une autorisation de la remplacer. Après réception et mise en production autorisée : préparer, vérifier l'empreinte du texte, enregistrer, puis exiger une vérification publique réussie. Conserver le reçu et l'identifiant de sauvegarde pour une restauration éventuelle.

## Safari owner onboarding

`/api/editorial/setup/github` prepares the official GitHub App Manifest flow.
The private GitHub App requests no repository permissions. The callback consumes
an expiring, browser-bound state with CAS, validates the immutable owner ID,
and saves only the OAuth client credentials in the encrypted R2 store. It never
retains or displays the generated PEM/webhook secret. Existing environment-based
OAuth credentials remain supported. GitHub login uses PKCE S256. After identity
verification, the owner sees the ChatGPT MCP URL and installation instructions.
Actual ChatGPT account availability must be validated by completing installation
and invoking an authenticated tool in an ordinary ChatGPT conversation.
