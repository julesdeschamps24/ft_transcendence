import { useEffect, useState } from "react";
import { Link } from "react-router";
import ProgressPanel from "../components/gamification/ProgressPanel.jsx";
import RewardToast from "../components/gamification/RewardToast.jsx";
import FilePicker from "../components/upload/FilePicker.jsx";
import UploadProgress from "../components/upload/UploadProgress.jsx";
import { request, uploadForm } from "../lib/api.js";
import { formatDays, rewardFrom } from "../lib/badges.js";
import { errorMessage, NETWORK_ERROR } from "../lib/messages.js";
import "./ChallengePage.css";

// Same rules as the API (apps/api/src/storage.js)
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// The time left is shown to the minute: no need to redraw every second
const TICK_MS = 30 * 1000;

// "Encore 5 h 12 min", or null once the challenge is over
function timeLeft(endsAt, now) {
  const minutes = Math.ceil((new Date(endsAt).getTime() - now) / 60000);
  if (minutes <= 0) {
    return null;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `Encore ${hours} h ${rest} min` : `Encore ${rest} min`;
}

// The daily challenge: today's theme and the time left, a form to enter,
// the day's entries, my progress and the rules
export default function ChallengePage() {
  // undefined while loading, false when nobody is signed in
  const [signedIn, setSignedIn] = useState(undefined);
  // The answer of GET /api/challenges/today
  const [today, setToday] = useState(null);
  // The answer of GET /api/me/progress
  const [progress, setProgress] = useState(null);
  const [loadError, setLoadError] = useState("");
  // Bumped to load everything again: after entering, or at midnight
  const [reloadKey, setReloadKey] = useState(0);
  const [reward, setReward] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    // The page may be left before the answer arrives
    let active = true;
    async function load() {
      try {
        // 200 with null when nobody is signed in (/api/me would answer 401)
        const session = await request("/api/auth/get-session");
        if (active) setSignedIn(Boolean(session.body?.user));
      } catch {
        if (active) {
          setSignedIn(false);
          setLoadError(NETWORK_ERROR);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    async function load() {
      try {
        const [challenge, mine] = await Promise.all([
          request("/api/challenges/today"),
          request("/api/me/progress"),
        ]);
        if (!active) return;
        const failed = [challenge, mine].find((res) => res.status !== 200);
        if (failed) {
          setLoadError(errorMessage(failed));
          return;
        }
        setLoadError("");
        setToday(challenge.body);
        setProgress(mine.body);
        // Badges reached before they existed: celebrated once, here
        const caughtUp = rewardFrom({ badges: mine.body.newBadges });
        if (caughtUp) setReward(caughtUp);
      } catch {
        if (active) setLoadError(NETWORK_ERROR);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [signedIn, reloadKey]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  if (signedIn === undefined || (signedIn && !today && !loadError)) {
    return <main className="challenge" aria-busy="true" />;
  }

  if (!signedIn || !today) {
    return (
      <main className="challenge">
        <p className="challenge-kicker">Défi du jour</p>
        <h1>Un thème par jour</h1>
        {loadError ? (
          <p className="challenge-error" role="alert">
            {loadError}
          </p>
        ) : (
          <p className="challenge-empty">
            <Link to="/signin">Connectez-vous</Link> pour découvrir le thème du
            jour et participer.
          </p>
        )}
      </main>
    );
  }

  const { challenge, myEntry, myStreak, myPoints, entries, total } = today;
  const left = timeLeft(challenge.endsAt, now);

  return (
    <main className="challenge">
      <p className="challenge-kicker">Défi du jour</p>
      <h1>{challenge.theme}</h1>
      <p className="challenge-time">
        {left ? `${left} pour participer.` : "Ce défi est terminé."}
      </p>
      {!left && (
        <button
          className="challenge-next"
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
        >
          Voir le nouveau défi
        </button>
      )}

      {loadError && (
        <p className="challenge-error" role="alert">
          {loadError}
        </p>
      )}

      {myEntry ? (
        <MyEntry entry={myEntry} streak={myStreak} />
      ) : (
        left && (
          <EntryForm
            day={challenge.day}
            points={myPoints}
            streak={myStreak}
            onEntered={(entered) => {
              setReward(entered);
              setReloadKey((k) => k + 1);
            }}
          />
        )
      )}

      <section className="challenge-section">
        <h2>Les participations du jour</h2>
        <p className="challenge-count">
          {total} participation{total > 1 ? "s" : ""}
          {total > entries.length && `, les ${entries.length} plus récentes`}
        </p>
        {entries.length === 0 ? (
          <p className="challenge-empty">
            Personne n'a encore participé. À vous de commencer !
          </p>
        ) : (
          <ul className="challenge-grid">
            {entries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>

      {progress && (
        <section className="challenge-section">
          <h2>Ma progression</h2>
          <ProgressPanel progress={progress} />
          <p className="challenge-link">
            <Link to="/leaderboard">Voir le classement</Link>
          </p>
        </section>
      )}

      <section className="challenge-section challenge-rules">
        <h2>Les règles</h2>
        <ul>
          <li>Un nouveau thème chaque jour à minuit, heure de Paris.</li>
          <li>
            Une participation par jour, avec un dessin publié le jour même.
          </li>
          <li>
            10 points par participation, plus 2 par jour d'affilée, jusqu'à 20.
          </li>
          <li>La série casse après un jour entier sans participation.</li>
          <li>Supprimer son dessin retire sa participation et ses points.</li>
        </ul>
      </section>

      <RewardToast reward={reward} onClose={() => setReward(null)} />
    </main>
  );
}

// Enters the challenge: publishes the image in the gallery, then enters it
function EntryForm({ day, points, streak, onEntered }) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  // null when nothing is being sent, otherwise from 0 to 1
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Donnez un titre à votre dessin.");
      return;
    }
    if (!file) {
      setError("Choisissez une image.");
      return;
    }
    const form = new FormData();
    form.append("title", trimmed);
    form.append("image", file);
    setError("");
    setProgress(0);
    try {
      const published = await uploadForm("/api/drawings", form, setProgress);
      if (published.status !== 201) {
        setError(errorMessage(published));
        return;
      }
      const entered = await request(`/api/challenges/${day}/entries`, {
        method: "POST",
        json: { drawingId: published.body.drawing.id },
      });
      if (entered.status !== 201) {
        // The first step went through: the drawing is in the gallery
        setError(
          `${errorMessage(entered)} Votre dessin est quand même publié dans la galerie.`,
        );
        return;
      }
      onEntered(
        rewardFrom({
          points: entered.body.entry.points,
          streak: entered.body.streak,
          badges: [...published.body.newBadges, ...entered.body.newBadges],
        }),
      );
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setProgress(null);
    }
  }

  const sending = progress !== null;

  return (
    <form className="challenge-card" onSubmit={handleSubmit} noValidate>
      <h2>Participer</h2>
      <p className="challenge-hint">
        Votre participation rapportera {points} points
        {streak > 0
          ? ` : série de ${formatDays(streak)} en cours, à prolonger aujourd'hui.`
          : "."}
      </p>
      <label htmlFor="entry-title">Titre</label>
      <input
        id="entry-title"
        type="text"
        value={title}
        maxLength={100}
        required
        onChange={(event) => setTitle(event.target.value)}
        disabled={sending}
      />
      <FilePicker
        id="entry-image"
        label="Image"
        types={IMAGE_TYPES}
        maxBytes={MAX_IMAGE_BYTES}
        file={file}
        onChange={setFile}
      />
      {sending && <UploadProgress value={progress} />}
      {error && (
        <p className="challenge-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending}>
        {sending ? "Envoi..." : "Participer"}
      </button>
    </form>
  );
}

function MyEntry({ entry, streak }) {
  return (
    <section className="challenge-card challenge-done">
      <img src={entry.drawing.imageUrl} alt={entry.drawing.title} />
      <div>
        <h2>Vous participez !</h2>
        <p>
          « {entry.drawing.title} » vous a rapporté {entry.points} points.
        </p>
        <p>Série : {formatDays(streak)}. Revenez demain pour la prolonger.</p>
      </div>
    </section>
  );
}

function EntryCard({ entry }) {
  const { drawing } = entry;
  return (
    <li className="entry-card">
      <img src={drawing.imageUrl} alt={drawing.title} loading="lazy" />
      <h3>{drawing.title}</h3>
      <p className="entry-meta">
        {drawing.author.displayUsername ?? drawing.author.username} ·{" "}
        {entry.points} points
      </p>
    </li>
  );
}
