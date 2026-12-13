# Galerie : brancher le front

Publier un dessin, parcourir la galerie, afficher un dessin, le supprimer. Tout passe par `/api/drawings` : il faut être connecté (voir [docs/auth.md](auth.md)).

Un dessin publié est une image : PNG, JPEG ou WebP, 5 Mo au plus. Publier depuis un tableau ou importer un fichier, c'est la même route. Les dessins envoyés pour une partie multijoueur restent privés des membres du salon jusqu'à la publication collective.

## Dans le front

La page `/gallery` (`apps/web/src/pages/GalleryPage.jsx`) fait tout ce qui suit, votes compris. Pour un autre formulaire avec un fichier, réutilisez ses deux composants : `FilePicker` (vérifie le type et la taille, montre un aperçu) et `UploadProgress` (barre de progression), dans `apps/web/src/components/upload/`, avec `uploadForm` de `apps/web/src/lib/api.js`.

## Publier

Depuis un tableau, le canvas devient un PNG :

```js
const blob = await new Promise((resolve) =>
  canvas.toBlob(resolve, "image/png"),
);

const form = new FormData();
form.append("title", title);
form.append("boardId", boardId); // seulement depuis un tableau
form.append("image", blob, "dessin.png");

const res = await fetch("/api/drawings", { method: "POST", body: form });
// 201 { drawing, newBadges }
```

Depuis un fichier choisi par l'utilisateur : `form.append("image", input.files[0])`.

- Ne mettez pas de `content-type` à la main : le navigateur le remplit lui-même avec le séparateur du formulaire.
- Le canvas est transparent là où rien n'est dessiné. Pour une image opaque, remplissez un fond blanc avant l'export.
- Pour une barre de progression, utilisez `XMLHttpRequest` et `xhr.upload.onprogress` : `fetch` ne donne pas l'avancement d'un envoi.
- `newBadges` : les badges que cette publication vient de faire gagner, souvent aucun (voir [docs/gamification.md](gamification.md)).

Le serveur vérifie tout, mais le front applique les mêmes règles pour afficher l'erreur avant d'envoyer :

- titre : 1 à 100 caractères, espaces autour retirés ;
- image : `file.type` parmi `image/png`, `image/jpeg`, `image/webp`, et `file.size` au plus `5 * 1024 * 1024`. Le serveur ne croit ni l'extension ni le type annoncé : il lit les premiers octets du fichier ;
- `boardId` : facultatif, il faut être membre du tableau.

## Parcourir et chercher

Les dessins de tout le monde, par pages, avec des filtres et un tri :

```js
const params = new URLSearchParams({ q: "chat", sort: "title", limit: 20 });
if (cursor) params.set("cursor", cursor);

const res = await fetch(`/api/drawings?${params}`);
const { drawings, nextCursor, total } = await res.json();
// nextCursor : à passer, avec les mêmes filtres, pour la page suivante.
// null à la dernière page. total : le nombre de dessins qui correspondent.
```

| Paramètre | Ce qu'il fait                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------- |
| `q`       | Des mots dans le titre, majuscules ignorées (« CHAT » trouve « Mon chat »). 100 caractères au plus. |
| `author`  | Le pseudo de l'auteur, majuscules ignorées.                                                         |
| `from`    | Publiés à partir de ce moment : une date ISO, comme `new Date(...).toISOString()`.                  |
| `to`      | Publiés jusqu'à ce moment, compris. Pas avant `from`.                                               |
| `sort`    | `recent` (le plus récent en premier, par défaut), `oldest`, `title` (A à Z), `title_desc` (Z à A).  |
| `limit`   | De 1 à 50, 20 par défaut.                                                                           |
| `cursor`  | Le `nextCursor` de la page précédente.                                                              |

- Un paramètre vide (`q=`) ne filtre rien.
- Pour une journée entière dans le fuseau de l'utilisateur : `from = new Date("2026-11-09T00:00").toISOString()` et `to = new Date("2026-11-09T23:59:59.999").toISOString()`.
- Les accents comptent : « ete » ne trouve pas « été ».

## Un dessin

```json
{
  "id": "6f1c0e2a-3b5d-4e8f-9a7b-1c2d3e4f5a6b",
  "title": "Mon chat",
  "authorId": "kJ9MaWQFgLBQ6eXohLcIjdqgrFdvuytd",
  "author": {
    "id": "kJ9MaWQFgLBQ6eXohLcIjdqgrFdvuytd",
    "username": "alice",
    "displayUsername": "Alice",
    "image": null
  },
  "boardId": null,
  "mimeType": "image/png",
  "size": 48213,
  "createdAt": "2026-11-09T15:30:12.345Z",
  "imageUrl": "/api/drawings/6f1c0e2a-3b5d-4e8f-9a7b-1c2d3e4f5a6b/image"
}
```

Pour l'afficher : `<img src={drawing.imageUrl} alt={drawing.title} loading="lazy" />`. Le cookie de session part tout seul, l'image n'est visible que pour les utilisateurs connectés. `size` est en octets, `boardId` vaut `null` pour une image importée ou si le tableau a été supprimé depuis.

## Routes

| Action                      | Requête                                                       | Réponse                                         |
| --------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| Publier                     | `POST /api/drawings` (formulaire, voir plus haut)             | 201 `{ drawing, newBadges }`                    |
| Envoyer un dessin de partie | `POST /api/drawings/rounds/:boardId/submission` (formulaire `title`, `image`) | 201 `{ submission }`            |
| Résultats de partie         | `GET /api/drawings/rounds/:boardId/submissions`               | 200 `{ participants, submissions, published, myVote, winners }` |
| Voter dans une partie       | `POST /api/drawings/rounds/:boardId/votes` `{ drawingId }`    | 201 `{ voteCount }`                             |
| Publier les résultats       | `POST /api/drawings/rounds/:boardId/publish`                  | 200 `{ publishedCount }`                        |
| Parcourir, chercher         | `GET /api/drawings?q=&author=&from=&to=&sort=&limit=&cursor=` | 200 `{ drawings, nextCursor, total }`           |
| Un dessin                   | `GET /api/drawings/:id`                                       | 200 `{ drawing }`                               |
| Voter, retirer son vote     | `POST` ou `DELETE /api/drawings/:id/vote`                     | 200 `{ voteCount, hasVoted }`                   |
| L'image                     | `GET /api/drawings/:id/image`                                 | 200, l'image                                    |
| Supprimer (l'auteur)        | `DELETE /api/drawings/:id`                                    | 204                                             |

La recherche ne voit que les dessins publiés : ceux d'une partie multijoueur restent cachés jusqu'à la publication des résultats.

## Erreurs

| Statut | `error`                  | Quand                                                                                                                                                                        |
| ------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`       | Titre, `boardId`, ou paramètre de recherche invalide (`from` après `to`, tri inconnu...), image absente, formulaire mal formé. `fields` donne le champ quand c'est possible. |
| 401    | `UNAUTHENTICATED`        | Pas connecté                                                                                                                                                                 |
| 403    | `NOT_AUTHOR`             | Supprimer le dessin de quelqu'un d'autre                                                                                                                                     |
| 403    | `NOT_A_GAME_PARTICIPANT` | Envoyer un dessin pour une partie pas lancée, ou dont vous n'êtes pas joueur                                                                                                 |
| 404    | `DRAWING_NOT_FOUND`      | Ce dessin n'existe pas, ou plus                                                                                                                                              |
| 404    | `BOARD_NOT_FOUND`        | `boardId` d'un tableau inexistant, ou dont vous n'êtes pas membre                                                                                                            |
| 404    | `IMAGE_NOT_FOUND`        | Le fichier de l'image a disparu du serveur                                                                                                                                   |
| 409    | `ALREADY_SUBMITTED`      | Le joueur a déjà envoyé son dessin pour cette partie                                                                                                                         |
| 409    | `SUBMISSIONS_INCOMPLETE` | Tous les participants n'ont pas encore envoyé leur dessin                                                                                                                    |
| 413    | `FILE_TOO_LARGE`         | Image de plus de 5 Mo                                                                                                                                                        |
| 415    | `UNSUPPORTED_FILE_TYPE`  | Ni PNG, ni JPEG, ni WebP                                                                                                                                                     |
| 429    | `TOO_MANY_UPLOADS`       | Plus de 20 images envoyées en une heure. Les envois refusés ne comptent pas.                                                                                                 |

Affichez un message en français par `error`, comme pour l'auth.

## Où sont les images

Dans `apps/api/uploads`, un fichier par dessin, nommé d'après son id. Sous Docker, c'est le volume `uploads` : les images survivent à un `docker compose down`. En dev, l'API crée le dossier au démarrage, et git l'ignore.
