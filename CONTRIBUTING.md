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
3. Relire le SQL créé dans `apps/api/prisma/migrations/`.
4. Commiter `schema.prisma` et le nouveau dossier de migration ensemble, dans la même PR.

Règles :

- Ne jamais modifier ni supprimer une migration déjà mergée dans `main` : en créer une nouvelle.
- Après un `git pull` qui apporte des migrations : `docker compose up -d --build migrate`.
- Pas de `prisma db push` ni de `prisma init` : on passe toujours par les migrations.
- `prisma`, `@prisma/client` et `@prisma/adapter-pg` restent à la même version exacte. Ne jamais suivre l'encadré qui propose `npm i prisma@latest` : `latest` pointe vers une version de test.

## Secrets

- Jamais de `.env` dans git.
- Chaque nouvelle variable d'environnement va dans `.env.example`, avec une valeur d'exemple.

## Langue

Code, commits et README en anglais. Issues, PR et discussions en français.
