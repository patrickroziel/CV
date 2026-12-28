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
