import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import DrawingCanvas from "../components/drawing/DrawingCanvas";
import { request } from "../lib/api.js";
import { NETWORK_ERROR } from "../lib/messages.js";
import { socket } from "../lib/socket.js";
// The canvas's own classes live there
import "./DrawingPage.css";

// The server's sheet, in its units (apps/api/src/strokes.js): the canvas
// then works in the same coordinates as everyone else
const SHEET = { width: 1600, height: 1200 };
// One layer for everyone: the server decides the order of the strokes
const LAYERS = [{ id: "board" }];

// What to tell the user for each error code of the socket, see docs/realtime.md
const MESSAGES = {
  VALIDATION_ERROR: "Ce trait n'a pas pu être enregistré.",
  BOARD_NOT_FOUND: "Ce tableau n'existe pas ou tu n'en fais pas partie.",
  NOT_IN_BOARD: "Tu n'es plus sur ce tableau. Recharge la page.",
  RATE_LIMITED: "Trop d'actions d'un coup, ralentis un peu.",
  BOARD_FULL: "Ce tableau est plein : il ne peut plus recevoir de traits.",
  NOTHING_TO_UNDO: "Tu n'as plus de trait à annuler.",
  NOT_OWNER: "Seul le créateur du tableau peut tout effacer.",
  INTERNAL_ERROR: "Problème côté serveur, réessaie.",
};
const NO_ANSWER = "Le serveur ne répond pas. Vérifie ta connexion puis réessaie.";

function message(code) {
  return MESSAGES[code] ?? "Une erreur est survenue, réessaie.";
}

function userName(user) {
  return user.displayUsername ?? user.username;
}

const CARD = "rounded-2xl border border-gray-200 bg-white p-5 text-gray-600";
const BUTTON =
  "rounded-lg bg-[#2563eb] px-4 py-2 font-bold text-white shadow-[3px_4px_0_#bfdbfe] transition hover:-translate-y-0.5 hover:bg-blue-700";
const SECONDARY =
  "rounded-lg border border-gray-200 bg-white px-4 py-2 font-bold text-gray-700 transition hover:-translate-y-0.5 hover:border-blue-200";
const TOAST =
  "fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border px-4 py-3 text-center text-sm font-semibold shadow-lg";

// Another board, another page: nothing of the previous one stays
export default function BoardPage() {
  const { boardId } = useParams();
  return <Board key={boardId} boardId={boardId} />;
}

function Board({ boardId }) {
  const canvasRef = useRef(null);
  // undefined while loading, null when signed out
  const [me, setMe] = useState(undefined);
  // From the routes: the invite code (creator only) and the creator
  const [details, setDetails] = useState(null);
  const [title, setTitle] = useState("");
  const [present, setPresent] = useState([]);
  const [joined, setJoined] = useState(false);
  const [offline, setOffline] = useState(false);
  // The board cannot be shown
  const [fatal, setFatal] = useState("");
  // An action failed: shown for a few seconds
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // 200 with null when nobody is signed in
        const session = await request("/api/auth/get-session");
        if (!active) return;
        const user = session.body?.user ?? null;
        setMe(user);
        if (!user) return;
        const res = await request(`/api/boards/${boardId}`);
        // A refusal is shown by board:join below, with the same code
        if (active && res.status === 200) setDetails(res.body.board);
      } catch {
        if (active) setFatal(NETWORK_ERROR);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [boardId]);

  const signedIn = Boolean(me);
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    let joins = 0;
    const canvas = () => canvasRef.current;
    const here = (payload) => payload?.boardId === boardId;
    // Others' previews are named by author and previewId: a previewId alone
    // could be reused by someone else
    const key = (authorId, previewId) => `${authorId}:${previewId}`;

    // On arrival and after every reconnection: the server forgot which board
    // this tab was on, and others may have drawn meanwhile
    async function join() {
      const attempt = ++joins;
      try {
        const res = await socket.timeout(5000).emitWithAck("board:join", { boardId });
        // Only the last answer counts
        if (!active || attempt !== joins) return;
        if (res.error) {
          setFatal(message(res.error));
          return;
        }
        setTitle(res.board.title);
        setFatal("");
        setOffline(false);
        setJoined(true);
        canvas()?.loadStrokes(res.strokes);
      } catch {
        if (active && attempt === joins) setFatal(NO_ANSWER);
      }
    }

    const listeners = {
      connect: join,
      connect_error: (err) => {
        if (err.message === "UNAUTHENTICATED") setMe(null);
        else setFatal("Connexion temps réel impossible. Recharge la page.");
      },
      disconnect: () => setOffline(true),
      "board:presence": (p) => {
        if (!here(p)) return;
        setPresent(p.users);
        canvas()?.keepPreviewsOf(p.users.map((user) => user.id));
      },
      "board:kicked": (p) => {
        if (!here(p)) return;
        setFatal(p.reason === "BOARD_DELETED" ? "Ce tableau a été supprimé." : "Tu ne fais plus partie de ce tableau.");
      },
      "stroke:preview": (p) => {
        if (here(p)) canvas()?.previewStroke(key(p.authorId, p.previewId), p);
      },
      "stroke:added": (p) => {
        if (!here(p)) return;
        canvas()?.addStroke(p.stroke, p.previewId && key(p.stroke.authorId, p.previewId));
      },
      "stroke:cancel": (p) => {
        if (here(p)) canvas()?.dropPreview(key(p.authorId, p.previewId));
      },
      "stroke:removed": (p) => {
        if (here(p)) canvas()?.removeStroke(p.strokeId);
      },
      "board:cleared": (p) => {
        if (here(p)) canvas()?.clearStrokes();
      },
    };
    for (const [event, listener] of Object.entries(listeners)) {
      socket.on(event, listener);
    }
    // The socket is shared with other pages: connect it if needed, never
    // disconnect it here
    if (socket.connected) join();
    else socket.connect();

    return () => {
      active = false;
      for (const [event, listener] of Object.entries(listeners)) {
        socket.off(event, listener);
      }
      if (socket.connected) socket.emit("board:leave");
    };
  }, [boardId, signedIn]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Our stroke was refused or got no answer: it leaves our screen, and its
  // preview leaves the others'
  const dropStroke = (previewId) => {
    socket.emit("stroke:cancel", { previewId });
    canvasRef.current?.dropPreview(previewId);
  };

  // Our finished stroke joins the list when the server answers: the list's
  // order is the order the server saved, the same for everyone
  const sendStroke = async (stroke) => {
    try {
      const res = await socket.timeout(5000).emitWithAck("stroke:add", stroke);
      if (res.error) {
        dropStroke(stroke.previewId);
        setNotice(message(res.error));
        return;
      }
      canvasRef.current?.addStroke(res.stroke, stroke.previewId);
    } catch {
      dropStroke(stroke.previewId);
      setNotice(NO_ANSWER);
    }
  };

  // A lost preview packet does not matter: the full stroke follows
  const sendPreview = (packet) => socket.volatile.emit("stroke:preview", packet);
  const cancelPreview = (previewId) => socket.emit("stroke:cancel", { previewId });

  const undo = async () => {
    try {
      const res = await socket.timeout(5000).emitWithAck("stroke:undo");
      if (res.error) setNotice(message(res.error));
      else canvasRef.current?.removeStroke(res.strokeId);
    } catch {
      setNotice(NO_ANSWER);
    }
  };

  const clear = async () => {
    // The server checks it too; this only spares a useless question
    if (details && details.ownerId !== me.id) {
      setNotice(MESSAGES.NOT_OWNER);
      return;
    }
    if (!window.confirm("Tout effacer pour tout le monde ?")) return;
    try {
      const res = await socket.timeout(5000).emitWithAck("board:clear");
      if (res.error) setNotice(message(res.error));
      else canvasRef.current?.clearStrokes();
    } catch {
      setNotice(NO_ANSWER);
    }
  };

  const shown = joined && !fatal;

  return (
    <section className="flex w-full justify-center bg-[#f7f7f8] px-2.5 pt-4 pb-10 sm:px-6 sm:pt-6">
      <div className="flex w-full max-w-[1063px] flex-col items-stretch gap-4">
        {me === undefined && !fatal && (
          <p className={CARD} aria-busy="true">
            Chargement du tableau...
          </p>
        )}

        {me === null && (
          <p className={CARD}>
            <Link to="/signin" className="font-bold text-[#2563eb] underline">
              Connecte-toi
            </Link>{" "}
            pour dessiner sur ce tableau.
          </p>
        )}

        {fatal && (
          <div className={`${CARD} flex flex-col items-start gap-3`} role="alert">
            <p className="m-0 font-semibold text-gray-800">{fatal}</p>
            <Link to="/" className={SECONDARY}>
              Retour à l'accueil
            </Link>
          </div>
        )}

        {me && !fatal && (
          <header className={`${CARD} flex flex-wrap items-center justify-between gap-4`}>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="m-0 text-xs font-bold tracking-wide text-[#2563eb] uppercase">Tableau partagé</p>
              <h1 className="m-0 truncate text-2xl font-bold text-gray-900">
                {title || details?.title || "Ouverture du tableau..."}
              </h1>
              {details?.code && (
                <p className="m-0 text-sm">
                  Code d'invitation : <strong className="font-mono tracking-wider text-gray-900">{details.code}</strong>
                </p>
              )}
              {present.length > 0 && (
                <ul className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0" aria-label="Sur le tableau">
                  {present.map((user) => (
                    <li key={user.id} className="rounded-full bg-blue-50 px-2.5 py-0.5 text-sm font-semibold text-blue-700">
                      {userName(user)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/boards/${boardId}/files`} className={BUTTON}>
                Fichiers du tableau
              </Link>
              <Link to="/" className={SECONDARY}>
                Accueil
              </Link>
            </div>
          </header>
        )}

        {me && (
          // Mounted as soon as we are signed in, so the strokes of the join
          // have somewhere to go; hidden until then. On a phone the canvas
          // takes the whole width, not just the sidebar's (fit-content in
          // DrawingPage.css, which an important utility overrides).
          <div className={shown ? "flex justify-center max-sm:[&_.drawing-workspace]:w-full!" : "hidden"}>
            <DrawingCanvas
              ref={canvasRef}
              players={LAYERS}
              myId="board"
              width={SHEET.width}
              height={SHEET.height}
              onStrokeEnd={sendStroke}
              onStrokePreview={sendPreview}
              onStrokeCancel={cancelPreview}
              onUndo={undo}
              onClear={clear}
            />
          </div>
        )}
      </div>

      {shown && offline && (
        <p className={`${TOAST} border-amber-200 bg-amber-50 text-amber-800`} role="status">
          Connexion perdue, reconnexion en cours...
        </p>
      )}
      {notice && !(shown && offline) && (
        <p className={`${TOAST} border-red-200 bg-red-50 text-red-700`} role="alert">
          {notice}
        </p>
      )}
    </section>
  );
}
