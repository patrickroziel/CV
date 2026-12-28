# patrickroziel.com — conduite de bascule

État du 28 décembre 2026. Aucune autorisation DNS donnée. Ne rien modifier avant accord distinct sur la cible et le mode. Ne jamais connecter un bac de test à la production.

## Préparation commune

- Relever à nouveau les enregistrements et règles de la zone. Arrêter en cas de différence avec les quatre A suivants, tous DNS seul, TTL 300 s. Racine 64.29.17.65 et 216.198.79.1. www 64.29.17.65 et 216.198.79.65. Exporter aussi les routes, paramètres TLS et règles de redirection dans un espace privé.
- Préserver les CNAME de vérification Bing et de media, MX, TXT, CAA, clés, historiques et sauvegardes. Ne jamais remplacer la zone. Vérifier certificat actif racine et www, absence de boucle, quotas gratuits et routes concurrentes.
- Capturer la dernière révision, writeSeq, ETag et l'empreinte du manifeste. Comparer les UUID, éditions et URL à la source courante. Un simple décompte ne prouve pas la parité. Arrêt si un retrait a eu lieu depuis la capture. Tester restauration et révocation avant ouverture.
- Tester la cible sur son hôte isolé. Contrôler 200/301/404, canonical, hreflang, sitemap, robots, médias, navigation et recherche à 390/768/1440 px, Vercel bloqué. La préproduction contient noindex. Créer une version de diffusion distincte après validation, sans dépendance au nom workers.dev du bac. Aucun accès aux anciennes versions privées.

## A — service complet

Exiger publication réelle isolée depuis les trois clients, authentification, traductions, retrait, sauvegarde et restauration, like, modération et commentaires, chargement des médias avec révocation, puis test de panne. Aucune bascule vers le Worker de test.

1. Bloquer les mutations sur l'ancien service, y compris les adresses directes, jetons et tâches différées. Attendre la fin des écritures et contrôler la dernière révision. Si ce verrou est impossible, rester en lecture seule.
2. Préparer l'unique écrivain et la génération de diffusion depuis la même source contrôlée. Tester sans écriture publique. Après accord, préparer les routes Worker patrickroziel.com/* et www.patrickroziel.com/* limitées à la cible validée. Activer le proxy uniquement sur les quatre A concernés. Aucune route générique sur les sous-domaines.
3. Vérifier les deux hôtes depuis plusieurs réseaux après propagation, sans cache. Surveiller erreurs 1102, 5xx, coût CPU, réponses API et cohérence des révisions. Ouvrir un seul écrivain après validation. Ne jamais promouvoir les données synthétiques.

## B — urgence en lecture seule

Si la production cesse réellement de répondre, préférer une copie de diffusion vérifiée, indépendante des API, sans toucher au secours patrickroziel-migration bbdcb930. Vérifier impérativement la fraîcheur des contenus, les retraits et les médias. Suspendre les formulaires, mutations, OAuth, commentaires et réactions avec une indication claire et une réponse 503 Retry-After sur les écritures. Ne jamais simuler un succès. Préserver les anciennes données. Après accord pour ce mode temporaire, appliquer uniquement les routes et le proxy décrits en A. Ne pas ouvrir les écritures. Si les garanties ne sont pas établies, ne pas publier la capture.

## Retour arrière

En cas de fuite, contenu retiré accessible, perte de routes, erreurs ou divergence, bloquer les mutations et contenir immédiatement les contenus concernés. Conserver les journaux et sauvegardes. Si Vercel est disponible, vérifier la révision et rapprocher les écritures avec comparaison conditionnelle. Restaurer les quatre A en DNS seul et TTL initial et retirer seulement les routes de bascule après propagation. Vérifier le domaine, Bing, les médias et TLS. Rouvrir un seul écrivain. Si Vercel reste suspendu, conserver le mode B validé avec accord. Ne jamais restaurer une ancienne base par-dessus des publications plus récentes.
