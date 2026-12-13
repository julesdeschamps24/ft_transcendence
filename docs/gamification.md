# Gamification : brancher le front

Le défi du jour, les points, les séries, le classement et les badges. Tout est enregistré en base et passe par l'API : il faut être connecté (voir [docs/auth.md](auth.md)).

## Dans le front

- La page `/challenge` (`apps/web/src/pages/ChallengePage.jsx`) : le thème et le temps restant, participer (publier puis inscrire le dessin), les participations du jour, ma progression et les règles. Un lien « Défi » dans la navigation.
- La page `/leaderboard` (`apps/web/src/pages/LeaderboardPage.jsx`) : les 20 premiers, ma ligne même plus bas, le podium en couleur. Un lien « Classement » dans la navigation.
- L'accueil (`apps/web/src/pages/Home.jsx`) : les 3 premiers du classement, avec leurs points. Connexion demandée, comme pour la page du classement.
- `RewardToast` (`apps/web/src/components/gamification/`) : la notification des points et des badges gagnés. `rewardFrom({ points, streak, badges })` (dans `apps/web/src/lib/badges.js`) prépare ce qu'elle montre, ou `null` s'il n'y a rien. La galerie s'en sert après une publication.
- `ProgressPanel` (même dossier) : points, rang, séries et badges avec leurs barres de progression. Il affiche la réponse de `GET /api/me/progress`, la page la charge : une page de profil peut le reprendre.
- `apps/web/src/lib/badges.js` : le nom et la description de chaque badge en français, à compléter quand l'API en ajoute un.

## Les règles

- **Défi du jour.** Chaque jour a un thème, le même pour tout le monde. Un jour va de minuit à minuit, heure de Paris, quel que soit le fuseau du joueur.
- **Participer.** Une fois par jour, avec un de ses dessins publié dans la galerie le jour même.
- **Points.** Une participation rapporte 10 points, plus 2 par jour d'affilée avant elle, avec au plus 10 points de plus : 10, 12, 14, 16, 18, puis 20 à partir du 6e jour de suite. Les points sont fixés au moment de la participation.
- **Série.** Le nombre de jours d'affilée avec une participation. Tant qu'on n'a pas encore participé aujourd'hui, la série compte jusqu'à hier : elle ne casse qu'après un jour entier sans participation.
- **Supprimer** le dessin d'une participation retire la participation et ses points. Les badges restent.
- **Classement.** Par total de points. À égalité, même rang, et le rang suivant est sauté : 1, 2, 2, 4. On y entre à sa première participation.
- **Badges.** Gagnés une fois, gardés pour toujours :

| Clé               | Ce qu'il faut                     |
| ----------------- | --------------------------------- |
| `first_drawing`   | Publier un dessin dans la galerie |
| `drawings_10`     | Publier 10 dessins                |
| `first_challenge` | Participer à un défi              |
| `challenges_10`   | Participer à 10 défis             |
| `streak_3`        | Participer 3 jours d'affilée      |
| `streak_7`        | Participer 7 jours d'affilée      |

L'API ne renvoie que les clés : leurs noms en français sont dans le front.

## Le défi du jour

```js
const res = await fetch("/api/challenges/today");
const { challenge, myEntry, myStreak, myPoints, entries, total } =
  await res.json();
```

```json
{
  "challenge": {
    "day": "2026-11-12",
    "theme": "Une bibliothèque magique",
    "endsAt": "2026-11-12T23:00:00.000Z"
  },
  "myEntry": null,
  "myStreak": 2,
  "myPoints": 14,
  "entries": [],
  "total": 0
}
```

- `endsAt` : la fin du défi (minuit à Paris), pour un compte à rebours.
- `myEntry` : ma participation du jour, ou `null`.
- `myStreak` : ma série en cours.
- `myPoints` : les points de ma participation, ou ceux qu'elle rapporterait si je participais maintenant.
- `entries` : les 24 dernières participations du jour, la plus récente en premier. `total` les compte toutes.

Une participation :

```json
{
  "id": "0b7e4c1a-9d2f-4a6b-8c3e-5f1a2b3c4d5e",
  "day": "2026-11-12",
  "points": 14,
  "createdAt": "2026-11-12T19:45:48.485Z",
  "drawing": {
    "id": "d6ccd5ac-69e2-4c2d-b12a-d92d25ed3acf",
    "title": "Ma biblio",
    "imageUrl": "/api/drawings/d6ccd5ac-69e2-4c2d-b12a-d92d25ed3acf/image"
  }
}
```

`drawing` est raccourci ici : il a tous les champs d'un dessin de la galerie, auteur compris (voir [docs/gallery.md](gallery.md)).

## Participer

Deux temps : publier le dessin dans la galerie, puis l'inscrire au défi, en donnant le jour affiché par la page.

```js
// 1. Publier (voir docs/gallery.md)
const published = await fetch("/api/drawings", { method: "POST", body: form });
const { drawing } = await published.json();

// 2. Participer au défi de ce jour
const res = await fetch(`/api/challenges/${challenge.day}/entries`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ drawingId: drawing.id }),
});
// 201 { entry, streak, newBadges }
```

- `streak` : la série, participation du jour comprise.
- Le jour dans l'adresse protège une page restée ouverte après minuit : elle reçoit `CHALLENGE_CLOSED` au lieu d'inscrire le dessin au défi suivant, qui a un autre thème. Rechargez alors le défi.

## Ma progression

```js
const res = await fetch("/api/me/progress");
```

```json
{
  "points": 34,
  "drawings": 5,
  "entries": 3,
  "currentStreak": 3,
  "bestStreak": 3,
  "rank": 1,
  "badges": [
    {
      "key": "first_drawing",
      "target": 1,
      "current": 1,
      "unlockedAt": "2026-11-12T19:47:40.666Z"
    },
    { "key": "drawings_10", "target": 10, "current": 5, "unlockedAt": null }
  ],
  "newBadges": []
}
```

- `rank` : `null` avant la première participation.
- `badges` : tous les badges, dans l'ordre du tableau plus haut. `current / target` donne une barre de progression ; `current` ne dépasse jamais `target`. `unlockedAt` vaut `null` tant que le badge n'est pas gagné.
- Pour les séries, `current` est la série en cours, mais le badge se gagne sur la meilleure : une série cassée depuis l'a quand même gagné.

## Les nouveaux badges

Trois réponses ont un champ `newBadges`, la liste des clés des badges que la requête vient de faire gagner (souvent vide) :

- `POST /api/drawings` (publier) ;
- `POST /api/challenges/:day/entries` (participer) ;
- `GET /api/me/progress`, qui donne aussi les badges atteints avant qu'ils existent (des dessins publiés avant les badges, par exemple).

Montrez-les à l'utilisateur (une notification) : c'est le seul moment où l'API les signale.

## Le classement

```js
const res = await fetch("/api/leaderboard?limit=20");
const { leaderboard, me } = await res.json();
```

```json
{
  "leaderboard": [
    {
      "rank": 1,
      "points": 34,
      "entries": 3,
      "user": {
        "id": "...",
        "username": "bob",
        "displayUsername": "Bob",
        "image": null
      }
    }
  ],
  "me": { "rank": 5, "points": 5, "entries": 1 }
}
```

- `limit` : de 1 à 50, 20 par défaut.
- À rang égal, les joueurs sont rangés par pseudo.
- `me` : ma ligne, même si je suis plus bas que `limit`. `null` avant ma première participation.

## Routes

| Action          | Requête                                             | Réponse                                                                                 |
| --------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Le défi du jour | `GET /api/challenges/today`                         | 200 `{ challenge, myEntry, myStreak, myPoints, entries, total }`                        |
| Participer      | `POST /api/challenges/:day/entries` `{ drawingId }` | 201 `{ entry, streak, newBadges }`                                                      |
| Ma progression  | `GET /api/me/progress`                              | 200 `{ points, drawings, entries, currentStreak, bestStreak, rank, badges, newBadges }` |
| Le classement   | `GET /api/leaderboard?limit=`                       | 200 `{ leaderboard, me }`                                                               |

## Erreurs

| Statut | `error`             | Quand                                                              |
| ------ | ------------------- | ------------------------------------------------------------------ |
| 400    | `VALIDATION_ERROR`  | `drawingId` qui n'est pas un uuid, `limit` hors de 1 à 50          |
| 400    | `DRAWING_NOT_TODAY` | Le dessin n'a pas été publié le jour du défi                       |
| 401    | `UNAUTHENTICATED`   | Pas connecté                                                       |
| 403    | `NOT_AUTHOR`        | Le dessin est à quelqu'un d'autre                                  |
| 404    | `DRAWING_NOT_FOUND` | Ce dessin n'existe pas, ou plus                                    |
| 409    | `CHALLENGE_CLOSED`  | `:day` n'est pas aujourd'hui : le défi est fini, rechargez la page |
| 409    | `ALREADY_ENTERED`   | Déjà une participation aujourd'hui                                 |
