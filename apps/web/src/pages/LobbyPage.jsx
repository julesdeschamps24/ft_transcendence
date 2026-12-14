import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiRequest } from "../lib/api";
import { connectSocket, socket } from "../lib/socket";
import Avatar from "../components/Avatar.jsx";
import "./LobbyPage.css";

function playerName(player) {
  return player.displayUsername ?? player.username;
}

// Same as the server: with two, each one votes for the other, always a tie
const MIN_PLAYERS = 3;

export default function LobbyPage() {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const [board, setBoard] = useState(null);
  const [players, setPlayers] = useState([]);
  const [presenceReceived, setPresenceReceived] = useState(false);
  const [error, setError] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  const joinRealtimeBoard = useCallback(async () => {
    try {
      const result = await socket.timeout(5000).emitWithAck("board:join", { boardId });
      if (result.error) {
        setError("Impossible de rejoindre ce salon. Vérifie que le salon existe et que tu en es membre.");
      }
    } catch {
      setError("Connexion au salon impossible. Vérifie que le serveur fonctionne puis réessaie.");
    }
  }, [boardId]);

  useEffect(() => {
    let active = true;
    let presenceSeen = false;
    const handlePresence = (payload) => {
      if (payload.boardId === boardId) {
        presenceSeen = true;
        setPlayers(payload.users);
        setPresenceReceived(true);
      }
    };
    const handleStarted = (payload) => {
      if (payload.boardId === boardId) navigate(`/draw/${boardId}`);
    };
    const handleConnectError = () => {
      setError("Connexion temps réel impossible. Recharge la page ou vérifie que l'API est démarrée.");
    };
    let joinedOnConnection = false;
    const handleConnect = () => {
      joinedOnConnection = true;
      joinRealtimeBoard();
    };

    async function start() {
      // Signed out, the salon and the socket would both answer 401: say so instead
      let session;
      try {
        session = await apiRequest("/api/auth/get-session");
      } catch {
        if (active) setError("Le serveur ne répond pas. Recharge la page.");
        return;
      }
      if (!active) return;
      if (!session?.user) {
        setSignedOut(true);
        return;
      }

      apiRequest(`/api/boards/${boardId}`)
        .then(({ board: loadedBoard }) => {
          if (!active) return;
          setBoard(loadedBoard);
          // The live presence may have come first: all the members, offline
          // ones included, would then replace who is really connected
          if (!presenceSeen) setPlayers(loadedBoard.members.map((member) => member.user));
          if (loadedBoard.startedAt) navigate(`/draw/${boardId}`, { replace: true });
        })
        .catch(() => {
          if (active) setError("Ce salon est introuvable ou tu n'as pas accès à celui-ci.");
        });

      socket.on("board:presence", handlePresence);
      socket.on("game:started", handleStarted);
      socket.on("connect", handleConnect);
      socket.on("connect_error", handleConnectError);
      connectSocket();
      if (socket.connected) {
        queueMicrotask(() => {
          if (active && !joinedOnConnection) handleConnect();
        });
      }
    }
    start();

    return () => {
      active = false;
      socket.off("board:presence", handlePresence);
      socket.off("game:started", handleStarted);
      socket.off("connect", handleConnect);
      socket.off("connect_error", handleConnectError);
      // Leaves the board's room only: the socket stays open (Nav owns it)
      socket.emit("board:leave");
    };
  }, [boardId, joinRealtimeBoard, navigate]);

  const startGame = async () => {
    setIsStarting(true);
    setError("");
    try {
      const result = await socket.timeout(5000).emitWithAck("game:start");
      const messages = {
        NOT_ENOUGH_PLAYERS: `Il faut au moins ${MIN_PLAYERS} joueurs connectés pour commencer.`,
        NOT_OWNER: "Seul le créateur du salon peut lancer la partie.",
        GAME_ALREADY_STARTED: "Cette partie a déjà commencé.",
      };
      if (result.error) {
        setError(messages[result.error] ?? "Impossible de lancer la partie. Réessaie.");
      }
    } catch {
      setError("Le serveur ne répond pas. Vérifie la connexion puis réessaie.");
    } finally {
      setIsStarting(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(board.code);
    } catch {
      setError("Impossible de copier le code. Sélectionne-le et copie-le manuellement.");
    }
  };

  const onlineCount = presenceReceived ? players.length : 0;

  return (
    <main className="lobby-page">
      <section className="lobby-card">
        <p className="lobby-kicker">Salon multijoueur</p>
        <h1>{board?.title ?? (signedOut ? "Rejoindre le salon" : "Chargement du salon...")}</h1>
        {signedOut && (
          <p className="text-xl text-gray-600">
            <Link to="/signin" className="font-bold text-blue-600 underline">
              Connecte-toi
            </Link>{" "}
            pour rejoindre ce salon.
          </p>
        )}
        {board?.code && (
          <div className="lobby-invite">
            <span>Code à partager</span>
            <strong>{board.code}</strong>
            <button type="button" onClick={copyCode}>Copier le code</button>
          </div>
        )}
        {board && (
          <>
            <p className="lobby-count">
              {onlineCount} / {board.maxPlayers} joueurs connectés
            </p>
            <div className="lobby-players" aria-label="Joueurs connectés">
              {players.map((player) => (
                <article className="lobby-player" key={player.id}>
                  <Avatar user={player} size={64} className="border-[3px] border-blue-100" />
                  {/* A new tab: leaving this page would take the player out of the salon */}
                  <strong>
                    <Link
                      to={`/users/${encodeURIComponent(player.username)}`}
                      target="_blank"
                      rel="noopener"
                      className="text-inherit no-underline hover:underline"
                    >
                      {playerName(player)}
                    </Link>
                  </strong>
                  {player.id === board.ownerId && <small>Créateur</small>}
                </article>
              ))}
              {Array.from({ length: Math.max(0, Math.min(board.maxPlayers, 8) - players.length) }, (_, index) => (
                <article className="lobby-player lobby-player--empty" key={`empty-${index}`}>
                  <span className="lobby-player-placeholder" aria-hidden="true">?</span>
                  <strong>En attente...</strong>
                </article>
              ))}
            </div>
            <p className="lobby-waiting">
              {onlineCount < MIN_PLAYERS
                ? `En attente de joueurs : il en faut au moins ${MIN_PLAYERS} pour commencer.`
                : board.code
                  ? "Le salon est prêt ! Tu peux lancer la partie."
                  : "Le salon est prêt ! Le créateur va lancer la partie."}
            </p>
            <section className="mx-auto mt-4 max-w-xl rounded-xl border border-gray-200 bg-gray-50 px-5 py-4 text-left text-lg text-gray-600">
              <h2 className="m-0 mb-2 text-2xl font-bold text-gray-700">Les règles</h2>
              <ol className="m-0 list-decimal space-y-1 pl-5">
                <li>Il faut au moins {MIN_PLAYERS} joueurs. Au lancement, un thème est tiré au sort : tout le monde dessine le même.</li>
                <li>Chacun dessine de son côté, puis envoie son dessin.</li>
                <li>Quand tout le monde a envoyé, chaque joueur vote pour son dessin préféré, sauf le sien. Un vote est définitif.</li>
                <li>Le dessin qui a le plus de voix gagne. Égalité possible.</li>
              </ol>
            </section>
            {/* A new tab: leaving this page would take the player out of the salon */}
            <Link
              className="lobby-files-link"
              to={`/boards/${board.id}/files`}
              target="_blank"
              rel="noopener"
            >
              Fichiers du salon
            </Link>
            {/* Same: a new tab keeps the player in the salon */}
            <Link
              className="mx-auto mt-2 block w-fit text-base font-semibold text-blue-600 hover:underline"
              to={`/boards/${board.id}`}
              target="_blank"
              rel="noopener"
            >
              Tableau partagé (dessin en direct)
            </Link>
            {Boolean(board.code) && (
              <button
                className="lobby-start"
                type="button"
                disabled={onlineCount < MIN_PLAYERS || isStarting}
                onClick={startGame}
              >
                {isStarting ? "Démarrage..." : "Lancer la partie"}
              </button>
            )}
          </>
        )}
        {error && <p className="lobby-page-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
