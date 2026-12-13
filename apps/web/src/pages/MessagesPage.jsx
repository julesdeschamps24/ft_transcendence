import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import Avatar from "../components/Avatar.jsx";
import { apiRequest } from "../lib/api";
import { sortFriends } from "../lib/friends.js";
import { socket } from "../lib/socket";

const MAX_LENGTH = 1000;
const SEND_ERRORS = {
  TOO_MANY_MESSAGES: "Doucement, attends un peu.",
  VALIDATION_ERROR: `Message vide ou trop long (${MAX_LENGTH} caractères au plus).`,
  USER_NOT_FOUND: "Ce joueur n'existe pas.",
  CANNOT_MESSAGE_SELF: "Tu ne peux pas t'écrire à toi-même.",
};

const card = "rounded-2xl bg-white text-gray-700 shadow-[4px_4px_0_#bfdbfe]";

// /messages and /messages/:username: friends on the left, the conversation
// on the right. On a phone, one column: the list, or the conversation.
export default function MessagesPage() {
  const { username } = useParams();
  // undefined while loading, null when signed out
  const [me, setMe] = useState(undefined);
  const [friends, setFriends] = useState([]);
  const [loadError, setLoadError] = useState("");
  // The open conversation, and for which username: { username, other,
  // messages } or { username, error }. Another username means it loads.
  const [chat, setChat] = useState({ username: null });

  // Who I am, and my friends for the list
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // 200 with null when signed out: no red 401 in the console
        const session = await apiRequest("/api/auth/get-session");
        if (!active) return;
        if (!session?.user) {
          setMe(null);
          return;
        }
        setMe(session.user);
        const result = await apiRequest("/api/friends");
        if (active) setFriends(result.friends);
      } catch {
        if (active) setLoadError("Impossible de charger tes conversations. Réessaie dans un instant.");
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const signedIn = Boolean(me);

  // The conversation of the URL: who the other is (for their id) and the
  // last 50 messages, the oldest first
  useEffect(() => {
    if (!username || !signedIn) return;
    let active = true;
    const path = encodeURIComponent(username);
    Promise.all([apiRequest(`/api/users/${path}`), apiRequest(`/api/messages/${path}`)])
      .then(([profile, history]) => {
        if (!active) return;
        setChat({
          username,
          other: { ...profile.user, isOnline: profile.isOnline },
          messages: history.messages,
        });
      })
      .catch((err) => {
        if (active) setChat({ username, error: err.message });
      });
    return () => {
      active = false;
    };
  }, [username, signedIn]);

  // Live online status of my friends (the list and the open conversation)
  useEffect(() => {
    const onPresence = ({ userId, isOnline }) => {
      setFriends((list) => list.map((f) => (f.id === userId ? { ...f, isOnline } : f)));
      setChat((current) =>
        current.other?.id === userId ? { ...current, other: { ...current.other, isOnline } } : current,
      );
    };
    socket.on("presence:update", onPresence);
    return () => socket.off("presence:update", onPresence);
  }, []);

  // The id only: a presence update changes the other's object, not who
  // the conversation is with, so the listener below stays in place
  const otherId = chat.username === username ? chat.other?.id : undefined;

  // Live messages. The server sends chat:message to the recipient and to
  // every tab of the sender: a message of another conversation is ignored,
  // one already in the list (the one I just sent) is not added twice.
  useEffect(() => {
    if (!me || !otherId) return;
    const onMessage = ({ message }) => {
      const inThisChat =
        (message.senderId === otherId && message.recipientId === me.id) ||
        (message.senderId === me.id && message.recipientId === otherId);
      if (!inThisChat) return;
      setChat((current) =>
        !current.messages || current.messages.some((m) => m.id === message.id)
          ? current
          : { ...current, messages: [...current.messages, message] },
      );
    };
    socket.on("chat:message", onMessage);
    return () => socket.off("chat:message", onMessage);
  }, [me, otherId]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <p className={`${card} m-0 p-6 text-center`} role="alert">{loadError}</p>
      </div>
    );
  }

  if (me === undefined) {
    return <div className="mx-auto max-w-5xl px-4 py-8 text-center text-gray-400" aria-busy="true">Chargement...</div>;
  }

  if (me === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <section className={`${card} p-6 text-center`}>
          <p className="m-0 mb-4 text-lg">Connecte-toi pour discuter avec tes amis.</p>
          <Link to="/signin" className="font-semibold text-blue-600 hover:underline">Se connecter</Link>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6">
      <header className="text-center">
        <p className="m-0 font-hand text-[28px] text-gray-400">Messages</p>
        <h1 className="m-0 font-hand text-[clamp(36px,6vw,56px)] text-gray-600">Tes discussions</h1>
      </header>
      <div className={`${card} flex h-[70vh] min-h-[420px] overflow-hidden`}>
        <aside
          aria-label="Mes amis"
          className={`${username ? "hidden md:flex" : "flex"} w-full flex-col border-gray-100 md:w-64 md:shrink-0 md:border-r`}
        >
          <FriendList friends={friends} current={username} />
        </aside>
        <section className={`${username ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
          {!username ? (
            <p className="m-auto p-6 text-center text-gray-400">Choisis un ami pour discuter.</p>
          ) : chat.username !== username ? (
            <p className="m-auto p-6 text-center text-gray-400" aria-busy="true">Chargement...</p>
          ) : chat.error ? (
            <ChatError code={chat.error} />
          ) : (
            <Conversation me={me} other={chat.other} messages={chat.messages} setChat={setChat} />
          )}
        </section>
      </div>
    </div>
  );
}

function FriendList({ friends, current }) {
  if (friends.length === 0) {
    return (
      <p className="m-0 p-4 text-gray-500">
        Pas encore d'amis. <Link to="/friends" className="font-semibold text-blue-600 hover:underline">Ajoute quelqu'un</Link> pour discuter.
      </p>
    );
  }
  return (
    <ul className="m-0 flex list-none flex-col overflow-y-auto p-2">
      {sortFriends(friends).map((friend) => {
        const isCurrent = friend.username === current;
        return (
          <li key={friend.id}>
            <Link
              to={`/messages/${encodeURIComponent(friend.username)}`}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-gray-700 no-underline hover:bg-gray-100 ${isCurrent ? "bg-blue-50" : ""}`}
            >
              <Avatar user={friend} size={40} online={friend.isOnline} />
              <span className="truncate font-semibold">{friend.displayUsername ?? friend.username}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ChatError({ code }) {
  const text = SEND_ERRORS[code] ?? "Impossible de charger cette conversation. Réessaie.";
  return (
    <div className="m-auto flex flex-col items-center gap-3 p-6 text-center">
      <p className="m-0" role="alert">{text}</p>
      <Link to="/messages" className="font-semibold text-blue-600 hover:underline">Retour aux messages</Link>
    </div>
  );
}

function Conversation({ me, other, messages, setChat }) {
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const name = other.displayUsername ?? other.username;
  const isMe = other.id === me.id;

  // Down to the last message each time one arrives. Scrolls the list only,
  // not the whole page (scrollIntoView would also move the window).
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (content.trim() === "") {
      setError("Écris un message avant d'envoyer.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const { message } = await apiRequest(`/api/messages/${encodeURIComponent(other.username)}`, {
        method: "POST",
        body: JSON.stringify({ content: content.trim() }),
      });
      setContent("");
      // The socket may have brought it already: never twice
      setChat((current) =>
        current.messages.some((m) => m.id === message.id)
          ? current
          : { ...current, messages: [...current.messages, message] },
      );
    } catch (err) {
      setError(SEND_ERRORS[err.message] ?? "Envoi impossible, réessaie.");
    } finally {
      setSending(false);
    }
  }

  // Enter sends, Shift+Enter goes to a new line (and Enter that ends an
  // accented letter being typed does nothing)
  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form.requestSubmit();
    }
  }

  return (
    <>
      <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
        <Link to="/messages" className="rounded-lg px-2 py-1 text-sm font-semibold text-blue-600 hover:bg-gray-100 md:hidden">
          Retour
        </Link>
        <Avatar user={other} size={40} online={other.isOnline} />
        <Link
          to={`/users/${encodeURIComponent(other.username)}`}
          className="min-w-0 truncate font-semibold text-gray-700 hover:underline"
        >
          {name}
        </Link>
      </header>

      <ol ref={listRef} aria-label={`Conversation avec ${name}`} className="m-0 flex flex-1 list-none flex-col gap-2 overflow-y-auto p-4">
        {messages.length === 0 && (
          <li className="m-auto text-gray-400">Aucun message. Dis bonjour !</li>
        )}
        {messages.map((m) => {
          const mine = m.senderId === me.id;
          return (
            <li key={m.id} className={`flex max-w-[80%] flex-col ${mine ? "items-end self-end" : "items-start self-start"}`}>
              {/* {m.content} is text: React escapes it, a <script> shows as text */}
              <p
                className={`m-0 rounded-2xl px-3 py-2 whitespace-pre-wrap break-words ${mine ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"}`}
              >
                {m.content}
              </p>
              <time dateTime={m.createdAt} className="mt-0.5 text-xs text-gray-400">
                {new Date(m.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              </time>
            </li>
          );
        })}
      </ol>

      {isMe ? (
        <p className="m-0 border-t border-gray-100 p-4 text-center text-gray-500">{SEND_ERRORS.CANNOT_MESSAGE_SELF}</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-1 border-t border-gray-100 p-3">
          <div className="flex items-end gap-2">
            <label htmlFor="chat-message" className="sr-only">Message pour {name}</label>
            <textarea
              id="chat-message"
              rows={2}
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                setError("");
              }}
              onKeyDown={handleKeyDown}
              required
              maxLength={MAX_LENGTH}
              placeholder="Écris un message..."
              aria-describedby="chat-message-help"
              className="min-w-0 flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-base text-gray-700 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
            />
            <button
              type="submit"
              disabled={sending}
              className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
            >
              Envoyer
            </button>
          </div>
          <p id="chat-message-help" className={`m-0 text-xs ${error ? "text-red-600" : "text-gray-400"}`} role={error ? "alert" : undefined}>
            {error || `Entrée pour envoyer, Maj+Entrée pour aller à la ligne. ${content.length} / ${MAX_LENGTH}`}
          </p>
        </form>
      )}
    </>
  );
}
