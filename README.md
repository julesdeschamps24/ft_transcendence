_This project has been created as part of the 42 curriculum by judescha, julifern, aaitbrah, alaualik._

# ft_transcendence

## Description

A real-time collaborative drawing and note-taking web app. Several users draw on the same board at the same time, share their work in a gallery, chat with their friends, and take part in a daily drawing challenge with badges and a leaderboard.

TODO: project name and key features.

## Instructions

### Prerequisites

- Docker Engine with the Compose plugin (`docker compose`, not `docker-compose`).
- For development without Docker only: Node.js 22.22 or later, and npm.

### Setup

Copy the example environment file, then set a password for the database:

```bash
cp .env.example .env
```

`docker compose` refuses to start while `POSTGRES_PASSWORD` is empty. Use letters and digits only. The password is only read when the database is created: to change it later, delete the database with `docker compose down -v`.

Then set `BETTER_AUTH_SECRET`, the secret that signs the session cookies, to a random value of at least 32 characters:

```bash
openssl rand -base64 32
```

`docker compose` and the API refuse to start without it. Changing it later signs everyone out.

For development without Docker, also replace `PASSWORD` in `DATABASE_URL` with the same password.

### Run

```bash
docker compose up --build
```

Then open <https://localhost:8443>. The certificate is self-signed, so the browser shows a warning the first time: accept it to continue.

Stop everything with `docker compose down`. The database is kept in a Docker volume; `docker compose down -v` deletes it too.

### Development

Run the front and the API on your machine, with hot reload, and only the database in Docker:

```bash
npm ci
docker compose up -d --build migrate
npm run dev --workspace=@repo/api
npm run dev --workspace=@repo/web
```

The second command starts the database and applies the migrations; run it again after pulling new ones. Run the API and the front in two terminals, then open <http://localhost:5173>. Calls to `/api` are forwarded to the API on port 3000.

To change the database schema, see [CONTRIBUTING.md](CONTRIBUTING.md#base-de-données).

## Resources

TODO: documentation, articles and tutorials used.

### AI usage

TODO: which tasks and which parts of the project AI was used for.

## Team Information

| Login    | Role(s)                                   | Responsibilities                                                                            |
| -------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| judescha | Tech Lead, Developer                      | Docker, reverse proxy, database, ORM, auth, real-time server, AI moderation                 |
| julifern | Developer                                 | Drawing canvas, stroke sync, collaborative canvas                                           |
| aaitbrah | Product Owner, Project Manager, Developer | UI kit, legal pages, profile and OAuth, friends, chat, notifications, README and task board |
| alaualik | Developer                                 | Drawing save and export, file management, gallery and search, gamification                  |

## Project Management

TODO: how the work is organized, tools (GitHub Issues), communication channels (Discord).

## Technical Stack

TODO: frontend, backend, database and why it was chosen, other libraries, justification of major choices.

## Database Schema

TODO: diagram or description of the tables, their relations, key fields and types.

## Features List

TODO: each feature, who worked on it, and what it does.

## Modules

| Module                                              | Type  | Points |
| --------------------------------------------------- | ----- | ------ |
| Frontend and backend frameworks                     | Major | 2      |
| Real-time features (WebSockets)                     | Major | 2      |
| User interaction (chat, profile, friends)           | Major | 2      |
| Standard user management                            | Major | 2      |
| Real-time collaborative features                    | Minor | 1      |
| ORM                                                 | Minor | 1      |
| Remote authentication (OAuth 2.0)                   | Minor | 1      |
| Two-Factor Authentication (2FA)                     | Minor | 1      |
| Gamification (daily challenge, leaderboard, badges) | Minor | 1      |
| File upload and management                          | Minor | 1      |
| Content moderation AI                               | Minor | 1      |
| Advanced search                                     | Minor | 1      |
| Support for additional browsers                     | Minor | 1      |
| **Total**                                           |       | **17** |

TODO: for each module, why it was chosen, how it was implemented, and who worked on it.

## Individual Contributions

TODO: what each member built, and the challenges they faced.
