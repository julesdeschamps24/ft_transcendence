# Contribuer

## Branches

- `main` doit toujours marcher. On ne pousse jamais directement dessus, et jamais de force push.
- Une branche par tâche, créée depuis `main` à jour : `feat/canvas-toolbar`, `fix/login-error`, `docs/readme-stack`.
- Une branche vit quelques jours au plus. Plus elle vit longtemps, plus les conflits sont gros.

## Commits

En anglais, courts, avec un préfixe qui dit le type de changement :

| Préfixe     | Quand                                                |
| ----------- | ---------------------------------------------------- |
| `feat:`     | nouvelle fonctionnalité                              |
| `fix:`      | correction de bug                                    |
| `docs:`     | documentation                                        |
| `refactor:` | réorganisation du code sans changer son comportement |
| `chore:`    | config, dépendances, outils                          |

Exemples : `feat: add eraser tool`, `fix: reject empty username`.

## Pull requests

1. Mettre la branche à jour : `git pull origin main`, puis régler les conflits s'il y en a.
2. Vérifier la checklist ci-dessous.
3. Ouvrir la PR vers `main`. Son titre suit le format des commits. Dans la description : ce qui change, comment le tester, et `Closes #12` si la PR termine une issue.
4. Une autre personne relit avant le merge. Les PR qui touchent l'API, la base de données ou l'auth sont relues par Jules.
5. Merger avec **Create a merge commit**, qui garde chaque commit de la branche dans l'historique de `main`, puis supprimer la branche.

### Checklist avant de demander une relecture

- [ ] L'app se lance sans erreur.
- [ ] `npm run lint` et `npm run format:check` passent.
- [ ] Aucune erreur ni warning dans la console de Chrome (le sujet le vérifie).
- [ ] Pas de `console.log` oublié.
- [ ] Les formulaires sont validés côté front et côté back.

## Issues

- Une tâche = une issue, assignée à quelqu'un.
- Labels : `bug`, `enhancement`, `documentation`, et `proposal` pour une idée faisable que l'équipe doit encore valider.
- Kolgou tient le tableau des tâches.

## Base de données

Le schéma est dans `apps/api/prisma/schema.prisma`. Pour le changer :

1. Modifier `schema.prisma`.
2. Créer la migration, avec un nom qui dit ce qu'elle fait :
   `npm run db:migrate --workspace=@repo/api -- --name add_drawing`
   Elle est appliquée sur ta base locale et le client Prisma est régénéré.
   Pas `npx prisma migrate dev` tout seul : depuis Prisma 7, il ne régénère plus le client, et Better Auth vérifie ses tables dans le client au démarrage.
3. Relire le SQL créé dans `apps/api/prisma/migrations/`.
4. Commiter `schema.prisma` et le nouveau dossier de migration ensemble, dans la même PR.

Règles :

- Ne jamais modifier ni supprimer une migration déjà mergée dans `main` : en créer une nouvelle.
- Après un `git pull` qui apporte des migrations : `docker compose up -d --build migrate`.
- Pas de `prisma db push` ni de `prisma init` : on passe toujours par les migrations.
- `prisma`, `@prisma/client` et `@prisma/adapter-pg` restent à la même version exacte. Ne jamais suivre l'encadré qui propose `npm i prisma@latest` : `latest` pointe vers une version de test.
- `User`, `Session`, `Account` et `Verification` sont les tables de Better Auth : ne pas renommer ni supprimer leurs champs. Un champ ajouté à `User` doit être optionnel (`String?`) ou avoir un `@default`, sinon toutes les routes d'auth échouent.

## Auth

Côté front, tout est dans [docs/auth.md](docs/auth.md).

Côté API, une route réservée aux utilisateurs connectés passe par `requireAuth`. Sans session valide, elle répond 401 `{ "error": "UNAUTHENTICATED" }` et la route n'est pas appelée :

```js
import { requireAuth } from "./requireAuth.js";

app.get("/api/drawings/:id", requireAuth, async (req, res) => {
  // req.user : l'utilisateur connecté
  const drawing = await prisma.drawing.findFirst({
    where: { id: req.params.id, ownerId: req.user.id },
  });
  // ...
});
```

- `requireAuth` vérifie seulement que quelqu'un est connecté. Vérifier qu'il a le droit de toucher à cette donnée (son dessin, sa conversation) reste le travail de la route, comme le `ownerId` ci-dessus.
- Pas de route sous `/api/auth/` : ce chemin appartient à Better Auth.

## Tableaux et temps réel

Côté front, tout est dans [docs/realtime.md](docs/realtime.md) : les routes des tableaux, la socket, le format des traits.

Côté API, un handler Socket.IO (`apps/api/src/realtime.js`) traite chaque message comme une requête publique : il vérifie que la socket est dans un tableau, valide les données avec Zod et attrape ses propres erreurs, car Socket.IO ne le fait pas.

## Galerie et fichiers

Côté front : [docs/gallery.md](docs/gallery.md) pour la galerie (publier, parcourir, afficher, supprimer), [docs/board-files.md](docs/board-files.md) pour les fichiers joints à un tableau.

Côté API, un fichier envoyé par un client se lit avec `readUpload` (`apps/api/src/upload.js`), qui le garde en mémoire, puis passe par `apps/api/src/storage.js` : son type se lit dans ses premiers octets (`detectFileType`), jamais dans son nom ni dans le type annoncé, et son chemin se construit avec `filePath`, qui n'accepte qu'un uuid.

## Gamification

Côté front : [docs/gamification.md](docs/gamification.md) (défi du jour, progression, classement, badges, et les règles du jeu).

Côté API, les règles des points et des séries sont dans `apps/api/src/scores.js`, les jours (minuit à minuit, heure de Paris) dans `apps/api/src/day.js`. Un badge se déclare dans `BADGES` (`apps/api/src/badges.js`), avec son nom en français côté front. Une nouvelle action qui peut faire gagner un badge appelle `awardBadgesAfter(req)` une fois réussie, et renvoie `newBadges` au front.

## Secrets

- Jamais de `.env` dans git.
- Chaque nouvelle variable d'environnement va dans `.env.example`, avec une valeur d'exemple.

## Langue

Code, commits et README en anglais. Issues, PR et discussions en français.
