# Tableaux et temps réel : brancher le front

Créer et rejoindre un tableau, puis dessiner à plusieurs dessus. Les tableaux passent par des routes classiques sous `/api/boards`. Le dessin passe par [Socket.IO](https://socket.io) 4.8.4, sur la même origine que la page.

Il faut être connecté pour tout ça : voir [docs/auth.md](auth.md). Le cookie de session sert aussi à la socket, il n'y a rien d'autre à envoyer.

## Les tableaux

Un tableau a un titre, un créateur et des membres. On le rejoint avec un code d'invitation de 8 caractères, que seul le créateur voit et peut changer. Les salons de jeu ont aussi une capacité (2 à 8 joueurs) et un mot de passe facultatif, stocké haché. Une partie ne démarre que si au moins deux membres sont connectés ; après le démarrage, aucun nouveau joueur ne peut rejoindre.

| Action                       | Requête                                     | Réponse                                         |
| ---------------------------- | ------------------------------------------- | ----------------------------------------------- |
| Mes tableaux                 | `GET /api/boards`                           | 200 `{ boards }`, le dernier rejoint en premier |
| Créer                        | `POST /api/boards` `{ title, maxPlayers?, password? }` | 201 `{ board }`, avec le code           |
| Rejoindre                    | `POST /api/boards/join` `{ code, password? }` | 200 `{ board: { id, title } }`                |
| Détail et membres            | `GET /api/boards/:id`                       | 200 `{ board }`, avec `members`                 |
| Nouveau code (créateur)      | `POST /api/boards/:id/code`                 | 200 `{ code }`, l'ancien ne marche plus         |
| Retirer un membre (créateur) | `DELETE /api/boards/:id/members/:userId`    | 204                                             |
| Quitter le tableau           | `DELETE /api/boards/:id/members/:monUserId` | 204                                             |
| Supprimer (créateur)         | `DELETE /api/boards/:id`                    | 204                                             |

`board` contient `id`, `title`, `code` (seulement pour le créateur), `ownerId`, `owner`, `maxPlayers`, `startedAt`, `participants`, `createdAt`, `updatedAt`. Le détail ajoute `members`, le premier arrivé en premier :

```json
{
  "joinedAt": "2026-11-09T13:59:45.975Z",
  "user": {
    "id": "dZSkGiXGkVkeqL1XXIgnteJLhU21B9JT",
    "username": "bob",
    "displayUsername": "Bob",
    "image": null
  }
}
```

`owner` et `user` ont la même forme. Jamais d'email.

- Titre : 1 à 100 caractères, espaces autour retirés.
- Code : majuscules ou minuscules, espaces et tirets acceptés (`4me8-2he5` marche). Pas de `0`, `O`, `1`, `I` ni `L`, pour qu'il se lise à voix haute.
- `maxPlayers` : de 2 à 8 (8 par défaut). Le serveur refuse les salons pleins.
- Un salon protégé nécessite le mot de passe lors de la première adhésion. Le serveur stocke uniquement son hash.
- Rejoindre un tableau dont on est déjà membre ne change rien et renvoie la même réponse.
- Le créateur ne peut pas quitter son tableau : il le supprime.
- Retirer un membre ou supprimer le tableau ferme aussi ses onglets ouverts dessus (voir `board:kicked`).

| Statut | `error`              | Quand                                                                                         |
| ------ | -------------------- | --------------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`   | Titre ou code invalide. `fields` donne le problème de chaque champ.                           |
| 400    | `OWNER_CANNOT_LEAVE` | Le créateur essaie de quitter son tableau                                                     |
| 401    | `UNAUTHENTICATED`    | Pas connecté                                                                                  |
| 403    | `NOT_OWNER`          | Action réservée au créateur                                                                   |
| 403    | `INVALID_ROOM_PASSWORD` | Mot de passe du salon incorrect                                                            |
| 404    | `BOARD_NOT_FOUND`    | Le tableau n'existe pas, ou vous n'en êtes pas membre (même réponse exprès), ou code inconnu. |
| 404    | `MEMBER_NOT_FOUND`   | La personne à retirer n'est pas membre                                                        |
| 409    | `BOARD_FULL`         | Le salon a atteint sa capacité                                                               |
| 409    | `GAME_ALREADY_STARTED` | La partie a déjà commencé                                                                   |
| 429    | `TOO_MANY_ATTEMPTS`  | 10 codes faux en 15 minutes. Les codes justes ne comptent pas.                                |

## Se connecter au temps réel

```bash
npm install socket.io-client@4.8.4 --save-exact --workspace=@repo/web
```

`apps/web/src/lib/socket.js` :

```js
import { io } from "socket.io-client";

// Sans URL, il se connecte à l'origine de la page, cookie de session compris.
// autoConnect: false : on attend que l'utilisateur soit connecté.
export const socket = io({ autoConnect: false });
```

```js
socket.connect(); // une fois connecté
socket.disconnect(); // à la déconnexion

socket.on("connect_error", (err) => {
  // err.message vaut "UNAUTHENTICATED" sans session valide
});
```

Toutes les demandes qui attendent une réponse passent par `socket.timeout(5000).emitWithAck(...)`. La réponse contient soit le résultat, soit `{ error }` (voir [Erreurs](#erreurs)). Si le serveur ne répond pas dans les 5 s, la promesse est rejetée : mettez un `try`/`catch`.

## Ouvrir un tableau

```js
const res = await socket.timeout(5000).emitWithAck("board:join", { boardId });
if (res.error) {
  // BOARD_NOT_FOUND : pas membre, ou tableau supprimé
} else {
  // res.board : { id, title }
  // res.strokes : les traits déjà dessinés, dans l'ordre (voir plus bas)
}

// En quittant la page du tableau
socket.emit("board:leave");
```

- Un onglet est sur un seul tableau à la fois : en rejoindre un autre quitte le premier.
- **Après une coupure**, Socket.IO se reconnecte tout seul, mais le serveur a oublié dans quel tableau était l'onglet. Rejoignez-le à chaque `connect`, et remplacez vos traits par ceux de la réponse : d'autres ont pu dessiner pendant la coupure.

```js
socket.on("connect", () => {
  if (currentBoardId) {
    openBoard(currentBoardId); // refait le board:join ci-dessus
  }
});
```

Le serveur envoie aussi :

| Event            | Données               | Quand                                                                                                                                 |
| ---------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `board:presence` | `{ boardId, users }`  | Quelqu'un arrive ou part. `users` est la liste complète des présents, une fois chacun même avec deux onglets.                         |
| `board:kicked`   | `{ boardId, reason }` | `MEMBER_REMOVED` (retiré, ou parti depuis un autre onglet) ou `BOARD_DELETED`. L'onglet n'est plus dans le tableau : quittez la page. |

Chaque `user` a la forme `{ id, username, displayUsername, image }`.

## Lancer une partie multijoueur

Le créateur lance le jeu depuis le salon. Le serveur vérifie qu'au moins deux membres distincts sont connectés, puis enregistre la liste des participants et envoie l'événement à tout le monde :

```js
const result = await socket.timeout(5000).emitWithAck("game:start");
// { participants: [userId, ...] } ou { error }
socket.on("game:started", ({ boardId, participants }) => {
  // Tous les clients du salon passent à l'écran de dessin
});
```

Le client termine son dessin via `POST /api/drawings/rounds/:boardId/submission` (formulaire `title` et `image`). Les résultats sont visibles aux membres avec `GET /api/drawings/rounds/:boardId/submissions`. Quand chaque participant a envoyé son dessin, chacun vote une fois pour un dessin qui n'est pas le sien avec `POST /api/drawings/rounds/:boardId/votes` (`{ drawingId }`). Les résultats donnent alors `voteCount` sur chaque dessin, `myVote` (le dessin choisi, ou `null`) et `winners` : les dessins qui ont le plus de voix, plusieurs en cas d'égalité, une fois que tous les participants ont voté (vide avant). Erreurs : 400 `CANNOT_VOTE_FOR_SELF`, 403 `NOT_A_GAME_PARTICIPANT`, 404 `DRAWING_NOT_FOUND`, 409 `ALREADY_VOTED` ou `SUBMISSIONS_INCOMPLETE`. Un membre peut aussi appeler `POST /api/drawings/rounds/:boardId/publish` pour publier les dessins ensemble.

## La feuille et les traits

Tout le monde dessine sur la même feuille de **1600 × 1200 unités**. Chaque écran l'affiche à sa taille, en gardant le format 4:3. Les coordonnées envoyées et reçues sont toujours en unités de la feuille, jamais en pixels d'écran :

```js
const rect = canvas.getBoundingClientRect();
const x = ((e.clientX - rect.left) * 1600) / rect.width;
const y = ((e.clientY - rect.top) * 1200) / rect.height;
const pressure = e.pointerType === "pen" ? e.pressure : 1;
```

Pour dessiner, mettez le contexte à l'échelle de la feuille une fois, puis travaillez en unités : `ctx.setTransform(canvas.width / 1600, 0, 0, canvas.height / 1200, 0, 0)`.

Un trait, tel que le serveur le renvoie :

```json
{
  "id": "0b9c3c2e-6f4e-4a59-9d6b-2f7f3e1c8a10",
  "authorId": "kJ9MaWQFgLBQ6eXohLcIjdqgrFdvuytd",
  "tool": "pen",
  "color": "#ff0000",
  "size": 4,
  "opacity": 0.5,
  "points": [
    [10, 20, 1],
    [30.5, 40, 0.5]
  ]
}
```

| Champ      | Valeur                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| `id`       | Donné par le serveur                                                                                    |
| `authorId` | Donné par le serveur : l'utilisateur qui l'a dessiné                                                    |
| `tool`     | `"pen"` ou `"eraser"`                                                                                   |
| `color`    | `#rrggbb`, renvoyé en minuscules. Pas pour la gomme.                                                    |
| `size`     | Épaisseur en unités, de 1 à 100                                                                         |
| `opacity`  | De 0,05 à 1. Pas pour la gomme.                                                                         |
| `points`   | `[x, y, pression]`. x et y arrondis au dixième, pression de 0 à 1 arrondie au centième (1 sans stylet). |

Redessiner un tableau, c'est rejouer ses traits **dans l'ordre de la liste** : la gomme efface ce qui a été dessiné avant elle, pas après.

- Stylo : `globalCompositeOperation = "source-over"`, épaisseur de chaque segment = `size` × la pression moyenne de ses deux points. Pour une opacité régulière, tracez le trait sur un canvas à part, puis posez-le avec `globalAlpha = opacity`. Sinon les segments qui se chevauchent sont plus foncés.
- Gomme : `globalCompositeOperation = "destination-out"`.

## Dessiner à plusieurs

Pendant le tracé, les autres voient un **aperçu**. Quand le stylet se lève, le trait complet est envoyé et gardé.

```js
// Au pointerdown : un nom pour l'aperçu de ce trait
const previewId = crypto.randomUUID();

// Toutes les 50 ms environ : les points pas encore envoyés, 200 au plus
socket.volatile.emit("stroke:preview", {
  previewId,
  tool,
  color,
  size,
  opacity,
  points: newPoints,
});

// Au pointerup : le trait complet
try {
  const res = await socket.timeout(5000).emitWithAck("stroke:add", {
    previewId,
    tool,
    color,
    size,
    opacity,
    points,
  });
  if (res.error) {
    socket.emit("stroke:cancel", { previewId }); // efface l'aperçu chez les autres
    // retirer le trait de l'écran, afficher l'erreur
  } else {
    // res.stroke : le trait avec son id, à ajouter à la fin de la liste
  }
} catch (err) {
  // Pas de réponse en 5 s : même chose qu'un refus
  socket.emit("stroke:cancel", { previewId });
}
```

- Pour la gomme, `tool: "eraser"` sans `color` ni `opacity`.
- `volatile` : si la connexion traîne, un paquet d'aperçu peut être perdu. Ce n'est pas grave, le trait complet arrive ensuite.
- Ajoutez votre trait à la liste **à la réponse**, pas avant. En attendant, affichez-le par-dessus, comme un aperçu. L'ordre de la liste est l'ordre d'arrivée des traits, le vôtre compris : c'est ce qui garantit la même image chez tout le monde.
- Au-delà de 5000 points, terminez le trait (`stroke:add`) et commencez-en un autre au même endroit.

Ce que le serveur envoie aux autres, et à vos autres onglets :

| Event            | Données                                                                | À faire                                                                                 |
| ---------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `stroke:preview` | `{ boardId, authorId, previewId, tool, color, size, opacity, points }` | Ajouter ces points à l'aperçu `authorId` + `previewId`                                  |
| `stroke:added`   | `{ boardId, stroke, previewId }`                                       | Retirer l'aperçu `stroke.authorId` + `previewId`, ajouter `stroke` à la fin de la liste |
| `stroke:cancel`  | `{ boardId, authorId, previewId }`                                     | Retirer cet aperçu                                                                      |
| `stroke:removed` | `{ boardId, strokeId }`                                                | Retirer ce trait et redessiner                                                          |
| `board:cleared`  | `{ boardId }`                                                          | Vider la liste                                                                          |

Pour la gomme, `color` et `opacity` sont absents. Retirez aussi les aperçus de quelqu'un qui disparaît de `board:presence`. `previewId` peut manquer dans `stroke:added` si le trait n'avait pas d'aperçu.

### Annuler, tout effacer

```js
// Retire votre dernier trait sur ce tableau, jamais celui d'un autre
const res = await socket.timeout(5000).emitWithAck("stroke:undo");
// res.strokeId : à retirer de la liste. NOTHING_TO_UNDO s'il n'y en a plus.

// Vide le tableau pour tout le monde. Seulement le créateur.
const res2 = await socket.timeout(5000).emitWithAck("board:clear");
// { ok: true }, ou NOT_OWNER
```

## Limites

Vérifiées par le serveur à chaque message.

| Quoi                       | Limite                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| Points par trait           | 5000                                                                                               |
| Points par paquet d'aperçu | 200                                                                                                |
| Traits par tableau         | 10 000, et 200 000 points au total                                                                 |
| Coordonnées                | x de -1600 à 3200, y de -1200 à 2400 : le stylet peut sortir de la feuille en dessinant            |
| Débit, par onglet          | 10 traits, annulations et effacements par seconde ; 30 aperçus par seconde (le surplus est ignoré) |

## Erreurs

Réponses de `emitWithAck` en cas d'échec : `{ error }`.

| `error`            | Quand                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR` | Données invalides : champ manquant, valeur hors limites, outil inconnu                  |
| `BOARD_NOT_FOUND`  | `board:join` sur un tableau inexistant, ou dont vous n'êtes pas membre                  |
| `NOT_IN_BOARD`     | Trait, annulation ou effacement sans avoir rejoint de tableau (ou après `board:kicked`) |
| `RATE_LIMITED`     | Plus de 10 écritures en une seconde                                                     |
| `BOARD_FULL`       | Le tableau a atteint 10 000 traits ou 200 000 points                                    |
| `NOTHING_TO_UNDO`  | Aucun trait à vous sur ce tableau                                                       |
| `NOT_OWNER`        | `board:clear` ou `game:start` par quelqu'un d'autre que le créateur                     |
| `NOT_ENOUGH_PLAYERS` | `game:start` avec moins de deux membres connectés                                    |
| `GAME_ALREADY_STARTED` | `game:start` après le début de la partie                                           |
| `INTERNAL_ERROR`   | Problème côté serveur, réessayez                                                        |

Affichez un message en français par `error`, comme pour l'auth.

## Sauvegarde

Chaque trait est enregistré en base avant d'être envoyé aux autres : redémarrer l'API ne perd aucun dessin. Une annulation ou un effacement est enregistré de la même façon. À l'ouverture d'un tableau, les traits sont relus depuis la base si personne n'était dessus.

## En dev, sans Docker

Le proxy Vite relaie `/socket.io`, WebSocket comprise (`apps/web/vite.config.js`) : rien à configurer. Si le port 3000 est pris, lancez l'API avec `PORT=3917` et le front avec `API_PORT=3917`.
