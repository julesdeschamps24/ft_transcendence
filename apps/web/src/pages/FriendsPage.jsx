import { useEffect, useState } from "react";
import { Link } from "react-router";
import Avatar from "../components/Avatar.jsx";
import { apiRequest } from "../lib/api";
import { socket } from "../lib/socket";
import { sortFriends } from "../lib/friends.js";

const USERNAME_RULE = "3 à 30 caractères : lettres, chiffres, _ et .";
const ADD_ERRORS = {
  USER_NOT_FOUND: "Aucun joueur avec ce pseudo.",
  CANNOT_ADD_SELF: "Tu ne peux pas t'ajouter toi-même.",
  ALREADY_FRIENDS: "Vous êtes déjà amis.",
};

const card = "rounded-2xl bg-white p-6 text-gray-700 shadow-[4px_4px_0_#bfdbfe]";
const inputClass =
  "w-full min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-base text-gray-700 focus:border-blue-600 focus:outline-2 focus:outline-blue-200 aria-[invalid=true]:border-red-500";
const primaryButton =
  "cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60";
const smallButton =
  "cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1 text-sm font-semibold text-gray-700 no-underline hover:bg-gray-100 disabled:cursor-wait disabled:opacity-60";

// /friends: my friends, their online status live, add and remove
export default function FriendsPage() {
  // undefined while loading, null when signed out
  const [friends, setFriends] = useState(undefined);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // 200 with null when signed out: no red 401 in the console
        const session = await apiRequest("/api/auth/get-session");
        if (!session?.user) {
          if (active) setFriends(null);
          return;
        }
        const result = await apiRequest("/api/friends");
        if (active) setFriends(result.friends);
      } catch {
        if (active) setLoadError("Impossible de charger tes amis. Réessaie dans un instant.");
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  // Live status: the server tells a user's friends when they come online
  // or go offline. The socket itself is opened and closed by the nav.
  useEffect(() => {
    const onPresence = ({ userId, isOnline }) =>
      setFriends((list) => list?.map((f) => (f.id === userId ? { ...f, isOnline } : f)));
    socket.on("presence:update", onPresence);
    return () => socket.off("presence:update", onPresence);
  }, []);

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <p className={`${card} m-0 text-center`} role="alert">{loadError}</p>
      </div>
    );
  }

  if (friends === undefined) {
    return <div className="mx-auto max-w-3xl px-4 py-8 text-center text-gray-400" aria-busy="true">Chargement...</div>;
  }

  if (friends === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <section className={`${card} text-center`}>
          <p className="m-0 mb-4 text-lg">Connecte-toi pour voir tes amis.</p>
          <Link to="/signin" className="font-semibold text-blue-600 hover:underline">Se connecter</Link>
        </section>
      </div>
    );
  }

  const added = (friend) =>
    setFriends((list) => (list.some((f) => f.id === friend.id) ? list : [...list, friend]));
  const removed = (id) => setFriends((list) => list.filter((f) => f.id !== id));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="text-center">
        <p className="m-0 font-hand text-[28px] text-gray-400">Amis</p>
        <h1 className="m-0 font-hand text-[clamp(36px,6vw,56px)] text-gray-600">Tes amis</h1>
      </header>
      <AddFriendForm onAdded={added} />
      <section className={card} aria-labelledby="friends-title">
        <h2 id="friends-title" className="m-0 mb-4 font-hand text-3xl text-gray-700">
          Mes amis ({friends.length})
        </h2>
        {friends.length === 0 ? (
          <p className="m-0 text-gray-500">
            Pas encore d'amis. Ajoute quelqu'un avec son pseudo, ou depuis son profil.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-gray-100 p-0">
            {sortFriends(friends).map((friend) => (
              <FriendRow key={friend.id} friend={friend} onRemoved={removed} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FriendRow({ friend, onRemoved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = friend.displayUsername ?? friend.username;
  const path = encodeURIComponent(friend.username);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      // 204 without a body: apiRequest resolves with null
      await apiRequest(`/api/friends/${path}`, { method: "DELETE" });
      onRemoved(friend.id);
    } catch (err) {
      // Already removed from another tab: the list catches up
      if (err.message === "NOT_FRIENDS") onRemoved(friend.id);
      else setError("Impossible de le retirer, réessaie.");
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <Avatar user={friend} size={48} online={friend.isOnline} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={`/users/${path}`} className="truncate font-semibold text-gray-700 hover:underline">
          {name}
        </Link>
        <span className={`text-sm whitespace-nowrap ${friend.isOnline ? "text-green-700" : "text-gray-400"}`} aria-hidden="true">
          {friend.isOnline ? "En ligne" : "Hors ligne"}
        </span>
      </div>
      {/* On a phone the buttons go under the name (48 px avatar + 12 px gap) */}
      <div className="flex basis-full gap-2 pl-[60px] sm:basis-auto sm:pl-0">
        <Link to={`/messages/${path}`} className={smallButton}>Message</Link>
        <button type="button" onClick={remove} disabled={busy} className={smallButton}>
          Retirer
        </button>
      </div>
      {error && <p className="m-0 w-full text-sm text-red-600" role="alert">{error}</p>}
    </li>
  );
}

// Adds a friend by username: direct and both ways, no request to accept
function AddFriendForm({ onAdded }) {
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState({ type: "", text: "" });
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const input = event.currentTarget.elements.username;
    const wanted = username.trim();
    // noValidate on the form: our message instead of the browser's bubble
    if (!input.validity.valid || wanted === "") {
      setStatus({ type: "error", text: USERNAME_RULE });
      input.focus();
      return;
    }
    setSending(true);
    setStatus({ type: "", text: "" });
    try {
      const { friend } = await apiRequest(`/api/friends/${encodeURIComponent(wanted)}`, { method: "POST" });
      onAdded(friend);
      setUsername("");
      setStatus({ type: "success", text: `${friend.displayUsername ?? friend.username} fait maintenant partie de tes amis.` });
    } catch (err) {
      setStatus({ type: "error", text: ADD_ERRORS[err.message] ?? "Ajout impossible, réessaie." });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={card} aria-labelledby="add-friend-title">
      <h2 id="add-friend-title" className="m-0 mb-4 font-hand text-3xl text-gray-700">Ajouter un ami</h2>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
        <label htmlFor="friend-username" className="font-semibold">Pseudo</label>
        <div className="flex flex-wrap gap-3">
          <input
            id="friend-username"
            name="username"
            type="text"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setStatus({ type: "", text: "" });
            }}
            required
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z0-9_.]+"
            autoComplete="off"
            aria-invalid={status.type === "error"}
            aria-describedby="friend-username-status"
            className={inputClass}
          />
          <button type="submit" disabled={sending} className={primaryButton}>
            {sending ? "Ajout..." : "Ajouter"}
          </button>
        </div>
        <p
          id="friend-username-status"
          role={status.type === "error" ? "alert" : "status"}
          className={`m-0 min-h-5 text-sm ${status.type === "error" ? "text-red-600" : "text-green-700"}`}
        >
          {status.text}
        </p>
      </form>
    </section>
  );
}
