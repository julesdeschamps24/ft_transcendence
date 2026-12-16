import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import ProgressPanel from "../components/gamification/ProgressPanel.jsx";
import RewardToast from "../components/gamification/RewardToast.jsx";
import FilePicker from "../components/upload/FilePicker.jsx";
import UploadProgress from "../components/upload/UploadProgress.jsx";
import { request, uploadForm } from "../lib/api.js";
import { formatDays, rewardFrom } from "../lib/badges.js";
import { errorMessage, NETWORK_ERROR } from "../lib/messages.js";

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
  // A drawing entered from the drawing page comes back with its reward
  const location = useLocation();
  const navigate = useNavigate();
  const [reward, setReward] = useState(() => location.state?.reward ?? null);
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

  // Shown once: a reload of the page does not show the reward again
  useEffect(() => {
    if (location.state?.reward) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  if (signedIn === undefined || (signedIn && !today && !loadError)) {
    return <main className="mx-auto box-border max-w-[1080px] px-4 pt-10 pb-[72px] font-hand text-gray-500 sm:px-10 sm:pt-14 sm:pb-24" aria-busy="true" />;
  }

  if (!signedIn || !today) {
    return (
      <main className="mx-auto box-border max-w-[1080px] px-4 pt-10 pb-[72px] font-hand text-gray-500 sm:px-10 sm:pt-14 sm:pb-24">
        <p className="m-0 text-center text-[28px] text-gray-400">Défi du jour</p>
        <h1 className="m-0 text-center text-[clamp(40px,7vw,72px)] leading-[1.1] text-gray-600 [overflow-wrap:anywhere]">Un thème par jour</h1>
        {loadError ? (
          <p className="m-0 font-sans text-sm text-red-600" role="alert">
            {loadError}
          </p>
        ) : (
          <p className="my-4 text-center text-[26px]">
            <Link className="text-blue-600" to="/signin">Connecte-toi</Link> pour découvrir le thème du
            jour et participer.
          </p>
        )}
      </main>
    );
  }

  const { challenge, myEntry, myStreak, myPoints, entries, total } = today;
  const left = timeLeft(challenge.endsAt, now);

  return (
    <main className="mx-auto box-border max-w-[1080px] px-4 pt-10 pb-[72px] font-hand text-gray-500 sm:px-10 sm:pt-14 sm:pb-24">
      <p className="m-0 text-center text-[28px] text-gray-400">Défi du jour</p>
      <h1 className="m-0 text-center text-[clamp(40px,7vw,72px)] leading-[1.1] text-gray-600 [overflow-wrap:anywhere]">{challenge.theme}</h1>
      <p className="mt-2 mb-8 text-center text-[26px]">
        {left ? `${left} pour participer.` : "Ce défi est terminé."}
      </p>
      {!left && (
        <button
          className="mx-auto mt-[-16px] mb-8 block cursor-pointer rounded-[10px] border-0 bg-blue-600 px-5 py-2.5 text-2xl font-bold text-white shadow-[3px_4px_0_#bfdbfe] hover:bg-blue-700 disabled:cursor-progress disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
        >
          Voir le nouveau défi
        </button>
      )}

      {loadError && (
        <p className="mb-6 font-sans text-sm text-center text-red-600" role="alert">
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

      <section className="mt-12">
        <h2 className="mb-2 mt-0 text-4xl text-gray-600">Les participations du jour</h2>
        <p className="mb-3.5 mt-0 font-sans text-sm">
          {total} participation{total > 1 ? "s" : ""}
          {total > entries.length && `, les ${entries.length} plus récentes`}
        </p>
        {entries.length === 0 ? (
          <p className="my-4 text-center text-[26px]">
            Personne n'a encore participé. À toi de commencer !
          </p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-6 p-0">
            {entries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>

      {progress && (
        <section className="mt-12">
          <h2 className="mb-2 mt-0 text-4xl text-gray-600">Ma progression</h2>
          <ProgressPanel progress={progress} />
          <p className="mt-5 mb-0 text-center text-2xl">
            <Link className="text-blue-600" to="/leaderboard">Voir le classement</Link>
          </p>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-2 mt-0 text-4xl text-gray-600">Les règles</h2>
        <ul className="m-0 pl-6 text-2xl">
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
      setError("Donne un titre à ton dessin.");
      return;
    }
    if (!file) {
      setError("Choisis une image.");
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
          `${errorMessage(entered)} Ton dessin est quand même publié dans la galerie.`,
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
    <form className="mx-auto mb-12 flex max-w-[520px] flex-col gap-2.5 rounded-2xl border border-gray-200 bg-white px-7 py-6 shadow-[5px_6px_0_#bfdbfe] max-sm:p-5" onSubmit={handleSubmit} noValidate>
      <h2 className="m-0 text-[32px] text-gray-600">Participer</h2>
      <p className="m-0 font-sans text-sm">
        Ta participation rapportera {points} points
        {streak > 0
          ? ` : série de ${formatDays(streak)} en cours, à prolonger aujourd'hui.`
          : "."}
      </p>
      <Link
        to={`/draw?defi=${day}`}
        className="mb-4 block rounded-xl bg-blue-600 p-3 text-center text-2xl font-bold text-white no-underline shadow-[4px_5px_0_#bfdbfe] hover:bg-blue-700"
      >
        Dessiner ma participation
      </Link>
      <p className="m-0 font-sans text-sm">Ou envoie une image déjà prête :</p>
      <label className="text-[23px] font-semibold" htmlFor="entry-title">Titre</label>
      <input
        className="rounded-lg border border-gray-300 px-3 py-[9px] font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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
        <p className="m-0 font-sans text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      <button className="cursor-pointer rounded-[10px] border-0 bg-blue-600 px-5 py-2.5 text-2xl font-bold text-white shadow-[3px_4px_0_#bfdbfe] hover:bg-blue-700 disabled:cursor-progress disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800" type="submit" disabled={sending}>
        {sending ? "Envoi..." : "Participer avec cette image"}
      </button>
    </form>
  );
}

function MyEntry({ entry, streak }) {
  return (
    <section className="mx-auto mb-12 flex max-w-[640px] flex-row items-center gap-5 rounded-2xl border border-gray-200 bg-white px-7 py-6 text-[22px] shadow-[5px_6px_0_#bfdbfe] max-[600px]:flex-col max-[600px]:items-start">
      <img className="w-40 shrink-0 aspect-[4/3] rounded-[10px] bg-gray-100 object-contain max-[600px]:w-full" src={entry.drawing.imageUrl} alt={entry.drawing.title} />
      <div>
        <h2 className="m-0 text-[32px] text-gray-600">Tu participes !</h2>
        <p className="my-1 wrap-anywhere">
          « {entry.drawing.title} » t'a rapporté {entry.points} points.
        </p>
        <p className="my-1">Série : {formatDays(streak)}. Reviens demain pour la prolonger.</p>
      </div>
    </section>
  );
}

function EntryCard({ entry }) {
  const { drawing } = entry;
  return (
    <li className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-[5px_6px_0_#e5e7eb]">
      <img className="aspect-[4/3] w-full rounded-[10px] bg-gray-100 object-contain" src={drawing.imageUrl} alt={drawing.title} loading="lazy" />
      <h3 className="mt-1 mb-0 wrap-anywhere text-[26px] text-gray-600">{drawing.title}</h3>
      <p className="m-0 font-sans text-[13px]">
        {drawing.author.displayUsername ?? drawing.author.username} ·{" "}
        {entry.points} points
      </p>
    </li>
  );
}
