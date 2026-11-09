# Auth : brancher le front

Inscription, connexion et session, côté front. L'API utilise [Better Auth](https://www.better-auth.com) 1.7.12.

Tout passe par la même origine que la page : Nginx sous Docker (`https://localhost:8443`), le proxy Vite en dev (`http://localhost:5173`). Il n'y a donc pas d'URL d'API à configurer : le navigateur pose et renvoie le cookie de session tout seul. Ce cookie est `httpOnly`, le JavaScript de la page ne peut pas le lire, et c'est voulu.

## Avec le client Better Auth (conseillé)

Il gère le cookie et donne un hook React pour savoir qui est connecté, partout dans l'app.

```bash
npm install better-auth@1.7.12 --save-exact --workspace=@repo/web
```

`apps/web/src/lib/authClient.js` :

```js
import { createAuthClient } from "better-auth/react";
import { usernameClient } from "better-auth/client/plugins";

// Sans baseURL, il parle à /api/auth sur l'origine de la page
export const authClient = createAuthClient({ plugins: [usernameClient()] });
```

```js
// Inscription. L'utilisateur est connecté dans la foulée.
const { data, error } = await authClient.signUp.email({
  email,
  password,
  username: pseudo,
});

// Connexion, déconnexion
await authClient.signIn.email({ email, password });
await authClient.signOut();

// Dans un composant : qui est connecté ? session vaut null si personne.
const { data: session, isPending } = authClient.useSession();
// session?.user.displayUsername

// Pseudo libre ? (pour l'afficher pendant la saisie)
const { data } = await authClient.isUsernameAvailable({ username: pseudo });
// data.available

// Changer de pseudo
await authClient.updateUser({ username: pseudo });
```

Le serveur ne lit que le pseudo : `name` et `displayUsername` en sont des copies, qu'il remplit lui-même. `image` est refusée, les avatars auront leur propre route.

Chaque appel renvoie `{ data, error }`. En cas d'échec, `error` contient `code`, `message` et `status` (voir [Erreurs](#erreurs)).

## Routes

Pour `fetch` à la main : corps en JSON avec `content-type: application/json`.

| Action               | Requête                                                        | Réponse                                                               |
| -------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Inscription          | `POST /api/auth/sign-up/email` `{ username, email, password }` | 200 `{ token, user }`, cookie posé                                    |
| Connexion            | `POST /api/auth/sign-in/email` `{ email, password }`           | 200 `{ redirect, token, user }`, cookie posé                          |
| Déconnexion          | `POST /api/auth/sign-out` `{}`                                 | 200 `{ success: true }`                                               |
| Session              | `GET /api/auth/get-session`                                    | 200 `{ session, user }`, ou `null` sans session. Prolonge la session. |
| Pseudo libre         | `POST /api/auth/is-username-available` `{ username }`          | 200 `{ available }`                                                   |
| Changer de pseudo    | `POST /api/auth/update-user` `{ username }`                    | 200 `{ status: true }`                                                |
| Utilisateur connecté | `GET /api/me`                                                  | 200 `{ user }`, ou 401 `{ error: "UNAUTHENTICATED" }`                 |

Le `token` des réponses est déjà dans le cookie : ne le stockez nulle part.

`user` contient `id`, `email`, `emailVerified`, `name` (copie du pseudo), `username` (en minuscules), `displayUsername` (tel que tapé, c'est lui qu'on affiche), `image` (toujours `null` pour l'instant), `createdAt`, `updatedAt`. Jamais le mot de passe.

Une session dure 7 jours. Elle est prolongée quand `get-session` est appelé (le hook `useSession` le fait).

## Erreurs

Les routes `/api/auth/*` répondent `{ code, message }`. Nos routes à nous, comme `/api/me`, répondent `{ error }`.

| Statut | `code`                                    | Quand                                                                                                                                     |
| ------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `USERNAME_REQUIRED`                       | Pseudo absent                                                                                                                             |
| 400    | `USERNAME_TOO_SHORT`, `USERNAME_TOO_LONG` | Moins de 3 ou plus de 30 caractères                                                                                                       |
| 400    | `INVALID_USERNAME`                        | Autre chose que lettres, chiffres, `_` et `.`                                                                                             |
| 400    | `IMAGE_NOT_ALLOWED`                       | `image` envoyée à l'inscription ou dans `update-user`                                                                                     |
| 400    | `USERNAME_IS_ALREADY_TAKEN`               | Pseudo déjà pris, majuscules ignorées                                                                                                     |
| 422    | `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`   | Mail déjà inscrit                                                                                                                         |
| 400    | `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG` | Moins de 8 ou plus de 128 caractères                                                                                                      |
| 400    | `VALIDATION_ERROR`                        | Mail invalide, ou champ manquant                                                                                                          |
| 401    | `INVALID_EMAIL_OR_PASSWORD`               | Connexion ratée. Même réponse que le mail existe ou non, exprès.                                                                          |
| 403    | `INVALID_ORIGIN`                          | Requête envoyée depuis un autre site                                                                                                      |
| 429    | aucun                                     | Plus de 3 essais en 10 s sur l'inscription ou la connexion. L'en-tête `x-retry-after` donne l'attente en secondes. Seulement sous Docker. |

Affichez un message en français par `code`, pas le `message` anglais du serveur.

## Validation dans le formulaire

Le sujet demande de valider côté front **et** côté back. Le serveur vérifie déjà tout ; le front applique les mêmes règles pour afficher l'erreur avant d'envoyer :

- pseudo : 3 à 30 caractères, `/^[a-zA-Z0-9_.]+$/` ;
- mail : `type="email"` sur le champ ;
- mot de passe : 8 à 128 caractères, et la confirmation identique.

## En dev, sans Docker

Dans `.env` : `BETTER_AUTH_SECRET` rempli et `BETTER_AUTH_URL=http://localhost:5173` (voir `.env.example`). Lancez l'API et le front, puis ouvrez `http://localhost:5173`. Pas de limite d'essais en dev.
