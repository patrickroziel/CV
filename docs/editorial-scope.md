# Scope dans Editorial V2

Le connecteur existant utilise `POST /api/editorial/v2/mcp` et les mêmes autorisations OAuth. La publication continue de passer par `editorial_prepare` puis `editorial_commit`.

| Outil | Champs Scope |
|---|---|
| `editorial_scope_catalog` | Renvoie les rubriques, œuvres et collections qui peuvent être sélectionnées, avec leurs identifiants. |
| `editorial_list` | `section: "scope"`. Filtres facultatifs `rubricId`, `collectionId`, `workId`, `query` et `status`. |
| `editorial_get` | Renvoie le contenu, `scopePlacement`, la version et les sauvegardes. |
| `editorial_prepare` | Les champs Scope sont facultatifs dans `changes`. La création d’une analyse de film ou de série utilise `section: "scope"`. |
| `editorial_commit` | Utilise le plan, son empreinte et un identifiant de demande stable. |

```json
{
  "rubricId": "series",
  "collectionId": "servant",
  "workId": "servant",
  "scopeNumbering": "auto",
  "audiovisualReferences": [{"season": 2, "episode": 4}],
  "spoilerWarning": {
    "fr": "Jusqu’au début de l’épisode 4 de la saison 2.",
    "en": "Up to the start of season 2, episode 4."
  }
}
```

`rubricId` accepte `films` ou `series`. Œuvre et collection sont facultatives. En mode `manual`, `episode` est le numéro éditorial saisi sous forme de chaîne. En mode `auto`, le serveur attribue le prochain numéro dans la collection. En mode `none`, le numéro est effacé. `articleSubtitle` est le sous-titre éditorial et `subtitle` reste disponible pour les anciennes séries. Les champs absents d’une mise à jour sont conservés. Une référence peut être retirée avec `null` pour l’œuvre ou la collection, ou avec une liste vide pour les références audiovisuelles.

Les œuvres et collections sont gérées depuis le back-office du site. Les URL publiques des articles restent `/air/{id}` et `/fr/air/{id}`.
