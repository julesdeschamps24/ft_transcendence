import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import Avatar from "../components/Avatar.jsx";
import { apiRequest } from "../lib/api";

const card = "rounded-2xl bg-white p-6 text-gray-700 shadow-[4px_4px_0_#bfdbfe]";
const primaryButton =
  "cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60";
const secondaryButton =
  "cursor-pointer rounded-xl border border-gray-300 bg-white px-4 py-2 font-semibold text-gray-700 hover:bg-gray-100 disabled:cursor-wait disabled:opacity-60";

// A user's public page: /users/:username
export default function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  // What the page shows, and for which username: { username, profile,
  // drawings } or { username, error }. A state for another username (the
  // previous page) means the new one is still loading.
  const [loaded, setLoaded] = useState({ username: null });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    // The page may change user (or close) before the answers arrive
    let active = true;
    async function load() {
      const result = { username };
      try {
        // 200 with null when signed out: no red 401 in the console
        const session = await apiRequest("/api/auth/get-session");
        if (!session?.user) {
          result.error = "UNAUTHENTICATED";
        } else {
          const [profile, list] = await Promise.all([
            apiRequest(`/api/users/${encodeURIComponent(username)}`),
            apiRequest(`/api/drawings?author=${encodeURIComponent(username)}&limit=12`),
          ]);
          result.profile = profile;
          result.drawings = list.drawings;
        }
      } catch (err) {
        // apiRequest throws an Error named after the API's error code
        result.error = err.message;
      }
      if (active) {
        setLoaded(result);
        setActionError("");
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [username]);

  if (loaded.username !== username) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center text-gray-400" aria-busy="true">
        Chargement du profil...
      </div>
    );
  }

  if (loaded.error) {
    const messages = {
      USER_NOT_FOUND: ["Ce joueur n'existe pas.", "/", "Retour à l'accueil"],
      UNAUTHENTICATED: ["Connecte-toi pour voir les profils.", "/signin", "Se connecter"],
    };
    const [text, to, label] = messages[loaded.error] ?? [
      "Impossible de charger ce profil. Réessaie dans un instant.",
      "/",
      "Retour à l'accueil",
    ];
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <section className={`${card} text-center`}>
          <p className="m-0 mb-4 text-lg" role="alert">{text}</p>
          <Link to={to} className="font-semibold text-blue-600 hover:underline">{label}</Link>
        </section>
      </div>
    );
  }

  const { profile, drawings } = loaded;
  const { user, stats, isFriend, isMe } = profile;
  // On my own page I am online, even before my socket has connected
  const isOnline = profile.isOnline || isMe;
  const name = user.displayUsername ?? user.username;
  const memberSince = new Date(user.createdAt).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Friendship goes both ways at once, no request to accept
  const toggleFriend = async () => {
    setBusy(true);
    setActionError("");
    const setFriend = (value) =>
      setLoaded((current) => ({ ...current, profile: { ...current.profile, isFriend: value } }));
    try {
      await apiRequest(`/api/friends/${encodeURIComponent(user.username)}`, {
        method: isFriend ? "DELETE" : "POST",
      });
      setFriend(!isFriend);
    } catch (err) {
      // Another tab already did it: the page catches up
      if (err.message === "ALREADY_FRIENDS") setFriend(true);
      else if (err.message === "NOT_FRIENDS") setFriend(false);
      else setActionError("Action impossible, réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  };

  const statTiles = [
    [stats.drawings, "Dessins publiés"],
    [stats.points, "Points"],
    [stats.badges.length, "Badges"],
  ];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <section className={`${card} flex flex-col items-center gap-6 sm:flex-row sm:items-start`}>
        <Avatar user={user} size={120} online={isOnline} />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center sm:items-start sm:text-left">
          <h1 className="m-0 max-w-full truncate font-hand text-5xl text-gray-700">{name}</h1>
          <p className="m-0 text-sm text-gray-500">
            {isOnline ? "En ligne" : "Hors ligne"} - Membre depuis le {memberSince}
          </p>
          {/* {user.bio} is text: React escapes it, a <script> shows as text */}
          <p className={`m-0 whitespace-pre-wrap break-words ${user.bio ? "" : "text-gray-400 italic"}`}>
            {user.bio || "Pas encore de bio"}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3 sm:justify-start">
            {isMe ? (
              <Link to="/settings" className={`${primaryButton} no-underline`}>
                Modifier mon profil
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleFriend}
                  disabled={busy}
                  className={isFriend ? secondaryButton : primaryButton}
                >
                  {isFriend ? "Retirer de mes amis" : "Ajouter en ami"}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/messages/${encodeURIComponent(user.username)}`)}
                  className={secondaryButton}
                >
                  Envoyer un message
                </button>
              </>
            )}
          </div>
          {actionError && <p className="m-0 text-sm text-red-600" role="alert">{actionError}</p>}
        </div>
      </section>

      <section className={`${card} grid grid-cols-3 gap-3 text-center`} aria-label="Statistiques">
        {statTiles.map(([value, label]) => (
          <div key={label} className="rounded-xl bg-gray-50 px-2 py-3">
            <p className="m-0 text-3xl font-bold text-blue-600">{value}</p>
            <p className="m-0 text-xs text-gray-500 sm:text-sm">{label}</p>
          </div>
        ))}
      </section>

      <section className={card}>
        <h2 className="m-0 mb-4 font-hand text-3xl text-gray-700">{isMe ? "Tes dessins" : "Ses dessins"}</h2>
        {drawings.length === 0 ? (
          <p className="m-0 text-gray-400">Aucun dessin publié pour l'instant.</p>
        ) : (
          <>
            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 md:grid-cols-4">
              {drawings.map((d) => (
                <li key={d.id}>
                  <figure className="m-0">
                    <img
                      src={d.imageUrl}
                      alt={d.title}
                      className="aspect-square w-full rounded-lg border border-gray-200 bg-white object-contain"
                    />
                    <figcaption className="mt-1 truncate text-sm text-gray-600">{d.title}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
            <Link
              to={`/gallery?author=${encodeURIComponent(user.username)}`}
              className="mt-4 inline-block font-semibold text-blue-600 hover:underline"
            >
              {isMe ? "Voir tous tes dessins" : "Voir tous ses dessins"}
            </Link>
          </>
        )}
      </section>
    </div>
  );
}
