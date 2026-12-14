_This project has been created as part of the 42 curriculum by judescha, julifern, aaitbrah, alaualik._

# ft_transcendence

## Description

**ft_transcendence** is a real-time drawing website. People sign up, draw together on shared boards, play drawing rounds against each other, and share their work in a public gallery. Around the drawings, they get a profile, friends, private messages and a daily challenge with badges and a leaderboard.

Key features:

- **Accounts**: sign-up with email and username, sign-in with GitHub, optional two-factor authentication (authenticator app and backup codes).
- **Profiles and friends**: public profile page, editable username, bio and avatar, friends list with live online status.
- **Private chat**: one-to-one messages, delivered live.
- **Boards**: private drawing boards joined with an invite code, where every member sees the others' strokes live.
- **Drawing rounds**: 3 to 8 players draw at the same time, then vote for their favorite drawing; the drawing with the most votes wins.
- **Gallery**: publish drawings, like them, search them with filters, sorting and pagination.
- **Files**: attach images and PDF files to a board.
- **Gamification**: a daily drawing theme, points with a streak bonus, badges and a leaderboard.

## Instructions

### Prerequisites

- Git, to clone the repository, and `make`.
- Docker Engine with the Compose plugin v2 or later (`docker compose`, not the old `docker-compose`). Tested with Docker Engine 29.9 and Docker Compose 5.6.
- `openssl`, to generate the secrets.
- Free ports: 8443 for the site, and 5432 for the database (bound to 127.0.0.1 only).
- For the first build: an Internet connection and about 3 GB of disk space (images and npm packages).
- A recent Google Chrome or Firefox.
- For development without Docker only: Node.js 22.22 or later, and npm.

### Setup

1. Clone the repository and enter it:

   ```bash
   git clone <repository-url> ft_transcendence
   cd ft_transcendence
   ```

2. Create the environment file from the example:

   ```bash
   cp .env.example .env
   ```

3. Generate two values and write them in `.env`:

   ```bash
   openssl rand -hex 24      # POSTGRES_PASSWORD: letters and digits only
   openssl rand -base64 32   # BETTER_AUTH_SECRET: at least 32 characters
   ```

   `docker compose` refuses to start while either is empty. The database password is only read when the database is created: to change it later, delete the database with `docker compose down -v`. `BETTER_AUTH_SECRET` signs the session cookies and encrypts the two-factor secrets: changing it later signs everyone out and breaks two-factor authentication for the accounts that turned it on.

4. Optional: sign-in with GitHub. Without these two variables the site works, only the "Continue with GitHub" button answers that the feature is unavailable.
   1. On GitHub, open Settings, Developer settings, OAuth Apps, New OAuth App.
   2. Set the Homepage URL to `https://localhost:8443`, and add two redirect URIs: `https://localhost:8443/api/auth/callback/github` (Docker) and `http://localhost:5173/api/auth/callback/github` (`npm run dev`).
   3. Copy the Client ID and a new client secret into `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `.env`. Set both or neither: the API refuses to start with only one.

### Run

```bash
make
```

`make` stops at once if `.env` is missing. Otherwise it builds the images and starts the four services in order: `db` (PostgreSQL), `migrate` (applies the database migrations, then exits), `api` and `web` (nginx). It returns once they are ready, which takes a few minutes the first time. `docker compose ps -a` then shows `db`, `api` and `web` as `healthy`, and `migrate` as `Exited (0)`.

Then open <https://localhost:8443>. The certificate is self-signed, so the browser shows a warning the first time: accept it to continue.

| Command      | What it does                                                               |
| ------------ | -------------------------------------------------------------------------- |
| `make`       | Builds and starts everything (`docker compose up --build --detach --wait`) |
| `make down`  | Stops everything; the database and the uploaded files are kept in volumes  |
| `make clean` | Stops everything and deletes the database and the uploaded files           |
| `make re`    | `make clean`, then `make`                                                  |

Without `make`, `docker compose up --build` does the same as `make`, with the logs in the terminal.

### Development

Run the front and the API on your machine, with hot reload, and only the database in Docker. In `.env`, first replace `PASSWORD` in `DATABASE_URL` with the database password; `BETTER_AUTH_URL` is already set for the development server.

```bash
npm ci
docker compose up -d --build migrate
npm run dev --workspace=@repo/api
npm run dev --workspace=@repo/web
```

The second command starts the database and applies the migrations; run it again after pulling new ones. Run the API and the front in two terminals, then open <http://localhost:5173>. Calls to `/api` and `/socket.io` are forwarded to the API on port 3000.

To change the database schema, see [CONTRIBUTING.md](CONTRIBUTING.md#base-de-données). The API routes and socket events are described in [docs/](docs/): [auth](docs/auth.md), [boards and real time](docs/realtime.md), [gallery](docs/gallery.md), [board files](docs/board-files.md), [gamification](docs/gamification.md).

## Resources

Documentation:

- [React](https://react.dev/), [React Router](https://reactrouter.com/), [Vite](https://vite.dev/guide/), [Tailwind CSS](https://tailwindcss.com/docs)
- [Express 5](https://expressjs.com/), [Socket.IO](https://socket.io/docs/v4/), [Zod](https://zod.dev/)
- [PostgreSQL](https://www.postgresql.org/docs/), [Prisma ORM](https://www.prisma.io/docs/orm), [Prisma Migrate](https://www.prisma.io/docs/orm/prisma-migrate)
- [Better Auth](https://www.better-auth.com/docs) and its [two-factor](https://www.better-auth.com/docs/plugins/2fa), [username](https://www.better-auth.com/docs/plugins/username) and [GitHub](https://www.better-auth.com/docs/authentication/github) pages
- [GitHub OAuth Apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps), [RFC 6238 (TOTP)](https://datatracker.ietf.org/doc/html/rfc6238)
- [MDN: Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API), [MDN: Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html), [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [Docker Compose](https://docs.docker.com/compose/), [nginx](https://nginx.org/en/docs/)

### AI usage

AI assistants (Anthropic's Claude, mostly through Claude Code) were used during the project, for:

- **Planning**: splitting the subject into modules and tasks, writing the GitHub issues with their API contracts, and checking the project against the subject and the evaluation sheet.
- **Back end**: writing and reviewing API routes, database migrations and the end-to-end test scripts, for profiles, friends, chat, two-factor authentication, GitHub sign-in, round votes, the gallery and gamification.
- **Front end**: building and fixing pages and components.
- **Documentation**: drafting the files in `docs/` and this README.

Generated code was read, run and tested before being merged, and each member reviewed the code of the parts they own.

## Team Information

| Login    | Name    | Role(s)                                   | Responsibilities                                                                                                                                               |
| -------- | ------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| judescha | Jules   | Tech Lead, Developer                      | Architecture, Docker, HTTPS, database and ORM, authentication, real-time server, all API routes of the last phase, two-factor, GitHub and shared board screens |
| aaitbrah | Ayoub   | Product Owner, Project Manager, Developer | Product decisions, task board, user interface: pages, navigation, drawing page, multiplayer mode, social pages                                                 |
| julifern | Julie   | Developer                                 | Drawing canvas: tools, pan and zoom, touch gestures                                                                                                            |
| alaualik | Antonio | Developer                                 | Stroke saving, gallery, file uploads, search, gamification                                                                                                     |

## Project Management

- **Work split**: by feature area, one owner per area (see Team Information). The Tech Lead built the skeleton first (Docker, database, auth, real-time server) so that the others could build on it.
- **Tracking**: a shared plan written at the start (roles, chosen modules, milestones), then GitHub Issues for the interface fixes and the tasks of the last phase, labelled and assigned to their owner, with the API contract the front needs.
- **Code flow**: one branch per task, pull requests into `main`, tested by their author before merge, short English commit messages with a type prefix. The rules are in [CONTRIBUTING.md](CONTRIBUTING.md).
- **Meetings**: a weekly voice meeting on Discord to review what was done and split the next tasks.
- **Communication**: Discord, in writing, between the meetings.

## Technical Stack

| Layer           | Technologies                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Front end       | React 19, React Router 8, Vite 8, Tailwind CSS 4, Socket.IO client                             |
| Back end        | Node.js 24, Express 5, Socket.IO 4, Better Auth 1.7, Zod 4, multer, pino                       |
| Database        | PostgreSQL 18, Prisma ORM 7 with versioned migrations                                          |
| Infrastructure  | Docker Compose (database, migrations, API, web), nginx serving the site in HTTPS               |
| Other libraries | express-rate-limit (rate limits), react-qr-code (2FA QR code), @uiw/react-color (color picker) |
| Tooling         | npm workspaces (`apps/api`, `apps/web`), ESLint, Prettier                                      |

Why these choices:

- **JavaScript everywhere**: one language for the whole team, front and back. The team chose plain JavaScript over TypeScript; Zod checks every input at the API boundary instead.
- **React and Express**: the most documented frameworks of their kind, known by part of the team, with a large choice of libraries.
- **Socket.IO** rather than raw WebSockets: rooms (one per board, one per user), automatic reconnection and acknowledgements, which the boards, the game and the chat all need.
- **PostgreSQL**: the data is relational (users, friendships, boards and their members, drawings, votes) and needs constraints, unique keys and transactions, for example to accept only one submission and one vote per player.
- **Prisma**: the schema is code, the client is generated from it, and every change is a reviewed SQL migration applied the same way in development and in Docker.
- **Better Auth**: a maintained authentication library rather than our own. It hashes passwords (scrypt), manages sessions in the database, and brings the username, two-factor and GitHub sign-in features as plugins.
- **nginx**: serves the built front, terminates HTTPS and forwards `/api` and `/socket.io` to the API, so the browser sees a single origin.

## Database Schema

PostgreSQL, managed by Prisma. The full schema with comments is in [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma).

```mermaid
erDiagram
    User ||--o{ Session : "signs in with"
    User ||--o{ Account : "has (password or GitHub)"
    User ||--o| TwoFactor : "may enable"
    User ||--o{ Friendship : "has friends"
    User ||--o{ Message : "sends and receives"
    User ||--o{ Board : owns
    User ||--o{ BoardMember : "joins boards"
    Board ||--o{ BoardMember : has
    Board ||--o{ Stroke : contains
    Board ||--o{ BoardFile : "has files"
    Board ||--o{ Drawing : "round submissions"
    Board ||--o{ RoundVote : "round votes"
    User ||--o{ Drawing : draws
    Drawing ||--o{ DrawingVote : "gallery likes"
    Drawing ||--o{ RoundVote : receives
    Drawing ||--o| ChallengeEntry : "entered in"
    DailyChallenge ||--o{ ChallengeEntry : has
    User ||--o{ UserBadge : unlocks
```

| Table            | Key fields                                                                                                       | Notes                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `User`           | `id` text, `email` unique, `username` unique, `bio`, `image`, `twoFactorEnabled` boolean                         | Username stored in lowercase, `displayUsername` keeps the capitals    |
| `Session`        | `token` unique, `expiresAt`, `userId`                                                                            | Better Auth sessions, sent as an HTTP-only cookie                     |
| `Account`        | `providerId` (`credential` or `github`), `password` hash, `userId`                                               | One row per sign-in method                                            |
| `TwoFactor`      | `secret` and `backupCodes` (encrypted), `userId` unique, `failedVerificationCount`, `lockedUntil`                | Created when 2FA is turned on                                         |
| `Friendship`     | (`userId`, `friendId`) primary key                                                                               | Two rows per friendship, one in each direction                        |
| `Message`        | `senderId`, `recipientId`, `content` text, `createdAt`                                                           | Indexed on both directions of a conversation                          |
| `Board`          | `code` unique, `ownerId`, `maxPlayers` int, `passwordHash`, `startedAt`, `participants` text[], `theme`          | A board doubles as the lobby of a drawing round                       |
| `BoardMember`    | (`boardId`, `userId`) primary key, `joinedAt`                                                                    | Who may open a board                                                  |
| `Stroke`         | `seq` autoincrement, `boardId`, `authorId`, `tool` enum (pen, eraser), `color`, `opacity`, `size`, `points` JSON | Replayed in `seq` order                                               |
| `Drawing`        | `title`, `authorId`, `boardId`, `mimeType`, `size` int, `published` boolean, `gameSubmission` boolean            | The image file is on disk, named after the id                         |
| `DrawingVote`    | (`drawingId`, `userId`) primary key                                                                              | Likes in the gallery                                                  |
| `RoundVote`      | (`boardId`, `voterId`) primary key, `drawingId`                                                                  | One vote per player and round                                         |
| `BoardFile`      | `boardId`, `uploaderId`, `name`, `mimeType`, `size` int                                                          | Images and PDF files attached to a board                              |
| `DailyChallenge` | `day` date primary key, `theme`                                                                                  | One theme per day                                                     |
| `ChallengeEntry` | `day`, `userId`, `drawingId` unique, `points` int; unique (`userId`, `day`)                                      | One entry per user and day                                            |
| `UserBadge`      | (`userId`, `badge`) primary key, `unlockedAt`                                                                    | The badge rules are in code                                           |
| `Verification`   | `identifier`, `value`, `expiresAt`                                                                               | Short-lived values, such as the state of a GitHub sign-in in progress |

Deleting a user deletes their sessions, accounts, friendships, messages, boards, drawings and votes (`ON DELETE CASCADE`).

## Features List

| Feature                    | What it does                                                                                                           | Back end       | Front end           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------- |
| Sign-up and sign-in        | Email, unique username and password; session cookie; every route and socket checks the session                         | Jules          | Ayoub               |
| Two-factor authentication  | Authenticator app (QR code), 10 backup codes, "trust this device", lock after repeated wrong codes                     | Jules          | Jules, Ayoub        |
| Sign-in with GitHub        | OAuth 2.0; a new account gets a username built from the GitHub login                                                   | Jules          | Jules               |
| Profile and settings       | Public profile with stats and badges; edit username and bio; upload or remove an avatar, default avatar otherwise      | Jules          | Ayoub               |
| Friends and online status  | Add and remove friends, see who is online, updated live                                                                | Jules          | Ayoub               |
| Private chat               | Conversation history and live messages between two users, rate limited                                                 | Jules          | Ayoub               |
| Boards                     | Create a board, invite with a code, optional password, up to 8 players                                                 | Jules          | Ayoub               |
| Drawing canvas             | Pen and eraser, colors, sizes, pan and zoom with mouse and touch                                                       |                | Julie, Ayoub, Jules |
| Live collaborative drawing | Every stroke appears on the other members' screens and is saved                                                        | Jules, Antonio | Jules               |
| Drawing rounds (game)      | Lobby with rules, synchronized start, a random theme, everyone draws and submits, vote, winner, publish to the gallery | Ayoub, Jules   | Ayoub, Jules        |
| Gallery                    | Publish a drawing, browse, like, delete your own                                                                       | Antonio, Ayoub | Antonio, Ayoub      |
| Gallery search             | Filter by words, author and dates; four sort orders; pagination                                                        | Antonio        | Antonio             |
| Board files                | Attach images and PDF files to a board, with preview, progress bar and deletion                                        | Antonio        | Antonio             |
| Daily challenge            | A theme each day, drawn on the site; points with a bonus for days in a row                                             | Antonio        | Antonio             |
| Badges and leaderboard     | Six badges, progress panel, toast on unlock, ranking, top 3 on the home page                                           | Antonio        | Antonio             |
| Legal pages                | Privacy policy and terms of service, linked in the footer                                                              |                | Ayoub, Jules        |
| Infrastructure             | Docker Compose, HTTPS, migrations at startup, structured logs, validated configuration                                 | Jules          |                     |

## Modules

Major module = 2 points, Minor module = 1 point.

### Required 14 points

| Module                                                       | Type  | Points | Who            |
| ------------------------------------------------------------ | ----- | ------ | -------------- |
| Web: frameworks for both front end and back end              | Major | 2      | Everyone       |
| Web: real-time features (WebSockets)                         | Major | 2      | Jules, Ayoub   |
| Web: user interaction (chat, profile, friends)               | Major | 2      | Jules, Ayoub   |
| User management: standard user management and authentication | Major | 2      | Jules, Ayoub   |
| Web: ORM for the database                                    | Minor | 1      | Jules, Antonio |
| Web: file upload and management                              | Minor | 1      | Antonio, Jules |
| Web: advanced search                                         | Minor | 1      | Antonio        |
| Gaming: gamification system                                  | Minor | 1      | Antonio        |
| User management: remote authentication with OAuth 2.0        | Minor | 1      | Jules          |
| User management: two-factor authentication                   | Minor | 1      | Jules          |
| **Total**                                                    |       | **14** |                |

### Additional modules

| Module                                           | Type  | Points | Who                          |
| ------------------------------------------------ | ----- | ------ | ---------------------------- |
| Web: real-time collaborative features            | Minor | 1      | Jules, Antonio, Ayoub, Julie |
| Gaming: complete web-based game                  | Major | 2      | Ayoub, Jules, Julie          |
| Gaming: multiplayer game (more than two players) | Major | 2      | Ayoub, Jules                 |
| **Total with additional modules**                |       | **19** |                              |

### Why and how

- **Frameworks (front and back)**: React for a page made of many interactive parts (canvas, chat, lists), Express for a small and explicit API. React 19 with React Router on the front, Express 5 on the back, both in one npm workspace.
- **Real-time features**: drawing together and chatting only make sense live. A Socket.IO server shares the session cookie with the API: a socket without a valid session is refused, and so is a foreign origin. Each board is a room (strokes, presence, game start) and each user has a personal room (messages, friends' online status). Disconnections are handled: a user stays online while at least one tab is open, and a board member who reconnects gets the saved strokes back.
- **User interaction**: a profile page for every user (`/users/:username`), friends added and removed in one click with their list, and private messages stored in the database, sent through the API (validated, rate limited) and delivered through the socket.
- **Standard user management**: users edit their username and bio, upload an avatar (PNG, JPEG or WebP, 2 MB, checked by its first bytes, not by its name) or keep the default one, see their friends' online status, and have a public profile page with their stats and badges.
- **ORM**: Prisma describes every table in one schema file. Each change is a SQL migration committed with the code and applied automatically when the stack starts.
- **File upload and management**: drawings, avatars and board files (images and PDF). Type and size are checked in the browser and again on the server from the file's content; files are stored outside the web root and only served to users allowed to see them; images get a preview, uploads show a progress bar, and owners can delete their files.
- **Advanced search**: the gallery filters by words in the title, author and date range, sorts in four orders, and pages with a cursor plus the total count. The filters are kept in the address, so a search can be shared.
- **Gamification**: four of the listed elements, all stored in the database: a daily challenge, points with a streak bonus, six badges and a leaderboard. The user sees a progress panel and a toast when a badge unlocks; the rules are shown on the challenge page.
- **OAuth 2.0**: GitHub, through Better Auth. Only the user's public profile and email are requested. A GitHub account whose email already belongs to a password account is refused rather than merged, to prevent account takeover.
- **Two-factor authentication**: time-based codes from an authenticator app, turned on only after a first valid code, plus single-use backup codes. While the code is pending no session exists, and too many wrong codes require signing in again or lock the 2FA for 15 minutes. It protects the password sign-in: an account made with GitHub has no password on the site, and its settings explain that its second factor is GitHub's own two-factor authentication.
- **Real-time collaborative features**: several members draw on the same board at the same time; strokes are broadcast to the room, saved in order and replayed for late arrivals.
- **Web-based game and multiplayer**: a drawing round for 3 to 8 players (with two, each one would vote for the other: always a tie). The owner starts the round for everyone present in the lobby, and a theme is drawn at random for all of them; each player draws it and submits the drawing; once all drawings are in, each player votes for one drawing that is not theirs. The drawing with the most votes wins, with ties shown as such. The rules are displayed in the lobby.

## Individual Contributions

### Jules (judescha): Tech Lead, back end

- Repository skeleton: npm workspaces, linting, contribution rules.
- Infrastructure: Docker Compose with PostgreSQL, a migration step, the API and nginx in HTTPS; validated configuration, structured logs, graceful shutdown.
- Database and ORM setup, and the migration workflow.
- Authentication with Better Auth: email and username sign-up, sessions, protection of every route; later two-factor authentication and GitHub sign-in.
- Socket.IO server: authenticated connections, board rooms, presence, stroke broadcasting, personal rooms.
- Boards with invite codes; profiles, avatars, friends, online status, private messages and round votes.
- Front end in the last phase: two-factor settings and sign-in code page, GitHub button, the live shared board page, round votes and game rules, and fixes across the pages.
- Challenges and solutions:
  - Authenticating sockets like the API: the socket server reads the same session cookie through Better Auth when a socket connects, and refuses any other origin than the site's.
  - Keeping a user online across several tabs: the server counts the open sockets of each user, and announces "offline" only when the last one closes.
  - Keeping migrations in order while several branches changed the schema: one migration per change, named by date, regenerated on top of `main` before each merge, and documented in CONTRIBUTING.md.
  - Making GitHub accounts and password accounts coexist safely: a GitHub account whose email already belongs to a password account is refused instead of linked, since emails are never verified.

### Ayoub (aaitbrah): Product Owner, Project Manager, front end

- Product and planning: priorities, task board, follow-up of the issues.
- Pages: home, sign-in and sign-up, privacy policy and terms of service, not-found page, navigation and footer.
- Drawing page and multiplayer mode: lobby, synchronized round start, submissions, results page, export to PNG and publication, likes in the gallery.
- Last phase: profile, settings and avatar, friends with their online status, the live chat, and the two-factor settings of accounts made with GitHub.
- Challenges: starting a round at the same moment for every player and keeping each player's state consistent between the lobby, the drawing page and the results. The server starts the round and sends the same event with the theme to every player of the board at once, and stores the list of players on the board, so each page reads the round from the server instead of keeping it locally.

### Julie (julifern): Developer, drawing canvas

- The drawing canvas component: drawing tools, player management on the canvas, pan and zoom with the mouse, and touch gestures for tablets and phones.
- Challenges: telling apart a gesture that draws from one that moves or zooms the canvas, on touch screens as well as with a mouse. One finger draws; when a second finger touches the screen, the stroke in progress is cancelled and the two fingers move and zoom the canvas. With a mouse, holding the space bar or the middle button moves the canvas.

### Antonio (alaualik): Developer, gallery and gamification

- Saving and reloading the strokes of a board.
- Gallery: publishing drawings, image storage, listing, viewing and deleting.
- File uploads: shared storage and checks, board files, file picker and progress bar components.
- Gallery search: filters, sort orders, pagination and the search bar.
- Gamification: daily challenge, points and streaks, badges, leaderboard, challenge and leaderboard pages.
- Challenges: merging the upload, search and gamification branches with the multiplayer rounds, which had changed the same database schema, routes and navigation in the meantime. The branches were merged one after the other, each one bringing in the previous: the conflicts were resolved in those merge commits (the gallery keeps the votes of the rounds, search and badges ignore unpublished round drawings), then the result was checked with the migrations on an empty database, the end-to-end test script and the pages.
