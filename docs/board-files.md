# Fichiers d'un tableau : brancher le front

Les membres d'un tableau y joignent des fichiers de référence : des images (PNG, JPEG, WebP) ou des PDF, 10 Mo au plus. Seuls les membres du tableau les voient. Tout passe par `/api/boards/:id/files` : il faut être connecté (voir [docs/auth.md](auth.md)) et membre du tableau (voir [docs/realtime.md](realtime.md)).

## Dans le front

Le composant `BoardFiles` (`apps/web/src/components/BoardFiles.jsx`) fait tout ce qui suit : la liste, joindre avec aperçu et barre de progression, ouvrir, supprimer. Pour la page du tableau :

```jsx
<BoardFiles boardId={board.id} ownerId={board.ownerId} me={user} />
```

Le salon multijoueur (`/lobby/:id`) y mène par le lien « Fichiers du salon », qui ouvre `/boards/:id/files` dans un nouvel onglet.

## Joindre un fichier

```js
const form = new FormData();
form.append("file", input.files[0]);

const res = await fetch(`/api/boards/${boardId}/files`, {
  method: "POST",
  body: form,
});
// 201 { file }
```

- Un seul champ, `file`. Ne mettez pas de `content-type` à la main.
- Le nom du fichier sur l'ordinateur de l'utilisateur est gardé (dossiers retirés, 200 caractères au plus). Il s'affiche, et il est repris quand on télécharge le fichier.
- Pour une barre de progression, `XMLHttpRequest` et `xhr.upload.onprogress` (voir [docs/gallery.md](gallery.md)).
- Vérifiez avant d'envoyer : `file.type` parmi `image/png`, `image/jpeg`, `image/webp`, `application/pdf`, et `file.size` au plus `10 * 1024 * 1024`. Le serveur vérifie de toute façon le contenu du fichier, pas son nom.

## Un fichier

```json
{
  "id": "59dccba4-d52b-4335-b582-5695ff41e54c",
  "boardId": "f054d69b-17fc-4863-8fc3-8d407efe72b3",
  "uploaderId": "kJ9MaWQFgLBQ6eXohLcIjdqgrFdvuytd",
  "uploader": {
    "id": "kJ9MaWQFgLBQ6eXohLcIjdqgrFdvuytd",
    "username": "alice",
    "displayUsername": "Alice",
    "image": null
  },
  "name": "brief-été.pdf",
  "mimeType": "application/pdf",
  "size": 48213,
  "createdAt": "2026-11-09T16:30:12.345Z",
  "contentUrl": "/api/boards/f054d69b-17fc-4863-8fc3-8d407efe72b3/files/59dccba4-d52b-4335-b582-5695ff41e54c/content"
}
```

- Une image : `<img src={file.contentUrl} alt={file.name} loading="lazy" />`.
- Un PDF : un lien vers `contentUrl` avec `target="_blank"`. Le navigateur l'ouvre dans son lecteur.

## Routes

| Action                                    | Requête                                     | Réponse         |
| ----------------------------------------- | ------------------------------------------- | --------------- |
| Joindre                                   | `POST /api/boards/:id/files` (formulaire)   | 201 `{ file }`  |
| Les fichiers, le plus récent en premier   | `GET /api/boards/:id/files`                 | 200 `{ files }` |
| Le fichier lui-même                       | `GET /api/boards/:id/files/:fileId/content` | 200, le fichier |
| Supprimer (qui l'a joint, ou le créateur) | `DELETE /api/boards/:id/files/:fileId`      | 204             |

Supprimer le tableau supprime ses fichiers. Un membre retiré du tableau n'y a plus accès, mais les fichiers qu'il a joints restent.

## Erreurs

| Statut | `error`                 | Quand                                                                        |
| ------ | ----------------------- | ---------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`      | Pas de fichier, un champ en trop, formulaire mal formé                       |
| 401    | `UNAUTHENTICATED`       | Pas connecté                                                                 |
| 403    | `NOT_ALLOWED`           | Supprimer le fichier d'un autre sans être le créateur du tableau             |
| 404    | `BOARD_NOT_FOUND`       | Le tableau n'existe pas, ou vous n'en êtes pas membre                        |
| 404    | `FILE_NOT_FOUND`        | Ce fichier n'existe pas dans ce tableau, ou plus                             |
| 413    | `FILE_TOO_LARGE`        | Plus de 10 Mo                                                                |
| 415    | `UNSUPPORTED_FILE_TYPE` | Ni image PNG, JPEG ou WebP, ni PDF                                           |
| 429    | `TOO_MANY_UPLOADS`      | Plus de 30 fichiers joints en une heure. Les envois refusés ne comptent pas. |

Affichez un message en français par `error`, comme pour l'auth.
