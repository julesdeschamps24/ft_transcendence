import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import DrawingCanvas from "../components/drawing/DrawingCanvas";
import { apiRequest } from "../lib/api";
import { rewardFrom } from "../lib/badges.js";
import { withNext } from "../lib/next.js";
import "./DrawingPage.css";

const ERRORS = {
  UNAUTHENTICATED: "Connecte-toi pour enregistrer ton dessin.",
  NOT_A_GAME_PARTICIPANT: "Tu ne fais pas partie de cette partie.",
  BOARD_NOT_FOUND: "Ce salon n'existe plus.",
  FILE_TOO_LARGE: "L'image est trop volumineuse. Essaie un dessin plus simple.",
  ALREADY_SUBMITTED: "Tu as déjà envoyé ton dessin pour cette partie.",
  ALREADY_ENTERED: "Tu as déjà participé au défi d'aujourd'hui.",
  CHALLENGE_CLOSED: "Ce défi est terminé.",
};

// A free drawing and its title are kept in this tab (sessionStorage), so that
// leaving the page, to sign in for example, does not lose them. They come
// back on the next visit to /draw and are removed once published.
const DRAFT_IMAGE = "drawing-draft-image";
const DRAFT_TITLE = "drawing-draft-title";

// Returns false when the browser refuses (storage full or turned off)
function keep(key, value) {
  try {
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function forgetDraft() {
  sessionStorage.removeItem(DRAFT_IMAGE);
  sessionStorage.removeItem(DRAFT_TITLE);
}

// Three ways in:
// - /draw: the drawing goes to the gallery
// - /draw?defi=<day>: to the gallery, then into that day's challenge
// - /draw/<boardId>: a multiplayer round, sent to the other players
export default function DrawingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { boardId } = useParams();
  const [searchParams] = useSearchParams();
  const challengeDay = boardId ? null : searchParams.get("defi");
  const keepsDraft = !boardId && !challengeDay;
  const canvasRef = useRef(null);
  const [title, setTitle] = useState(() => (keepsDraft ? sessionStorage.getItem(DRAFT_TITLE) ?? "" : ""));
  const [status, setStatus] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  // What to draw: the round's theme or the day's challenge
  const [theme, setTheme] = useState("");

  const showError = useCallback((code, fallback) => {
    if (code === "UNAUTHENTICATED") setNeedsSignIn(true);
    if (code === "ALREADY_SUBMITTED") setAlreadySubmitted(true);
    setStatus(ERRORS[code] ?? fallback);
  }, []);

  // A round: its theme, or straight to the results once my drawing is sent
  useEffect(() => {
    if (!boardId) return;
    let active = true;
    apiRequest(`/api/drawings/rounds/${boardId}/submissions`)
      .then((round) => {
        if (!active) return;
        if (round.mySubmission) {
          navigate(`/results/${boardId}`, { replace: true });
        } else {
          setTheme(round.theme ?? "");
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.message === "GAME_NOT_STARTED") {
          navigate(`/lobby/${boardId}`, { replace: true });
          return;
        }
        showError(error.message, "Impossible de charger la partie. Recharge la page.");
      });
    return () => {
      active = false;
    };
  }, [boardId, navigate, showError]);

  // Free drawing: the drawing kept in this tab, if any
  useEffect(() => {
    if (!keepsDraft) return;
    const image = sessionStorage.getItem(DRAFT_IMAGE);
    if (!image) return;
    canvasRef.current.loadDataURL(image).catch(() => {
      sessionStorage.removeItem(DRAFT_IMAGE);
      setStatus("Ton dessin précédent n'a pas pu être rechargé.");
    });
  }, [keepsDraft]);

  // After each stroke, undo or reset
  const saveDrawing = () => {
    if (keepsDraft && !keep(DRAFT_IMAGE, canvasRef.current.toDataURL())) {
      setStatus("Ton navigateur refuse de garder ce dessin : il sera perdu si tu quittes la page.");
    }
  };

  const changeTitle = (value) => {
    setTitle(value);
    if (keepsDraft) keep(DRAFT_TITLE, value);
  };

  // Free drawing, signed out: said before drawing, not when publishing
  useEffect(() => {
    if (boardId || challengeDay) return;
    let active = true;
    apiRequest("/api/auth/get-session")
      .then((session) => {
        if (active && !session?.user) showError("UNAUTHENTICATED");
      })
      .catch(() => {
        if (active) setStatus("Impossible de lire ta session. Recharge la page.");
      });
    return () => {
      active = false;
    };
  }, [boardId, challengeDay, showError]);

  // The challenge: its theme, if it is still today's and I have not entered
  useEffect(() => {
    if (!challengeDay) return;
    let active = true;
    apiRequest("/api/challenges/today")
      .then((today) => {
        if (!active) return;
        if (today.challenge.day !== challengeDay) {
          setStatus(ERRORS.CHALLENGE_CLOSED);
        } else if (today.myEntry) {
          setStatus(ERRORS.ALREADY_ENTERED);
        } else {
          setTheme(today.challenge.theme);
        }
      })
      .catch((error) => {
        if (active) showError(error.message, "Impossible de charger le défi. Recharge la page.");
      });
    return () => {
      active = false;
    };
  }, [challengeDay, showError]);

  // Published, then entered in the challenge. If only the entry fails, the
  // drawing stays in the gallery: the player is told.
  const enterChallenge = async (published) => {
    try {
      const entered = await apiRequest(`/api/challenges/${challengeDay}/entries`, {
        method: "POST",
        body: JSON.stringify({ drawingId: published.drawing.id }),
      });
      const reward = rewardFrom({
        points: entered.entry.points,
        streak: entered.streak,
        badges: [...published.newBadges, ...entered.newBadges],
      });
      navigate("/challenge", { state: { reward } });
    } catch (error) {
      setStatus(`${ERRORS[error.message] ?? "L'inscription au défi a échoué."} Ton dessin est quand même publié dans la galerie.`);
    }
  };

  const publishDrawing = async (event) => {
    event.preventDefault();
    if (!title.trim()) {
      setStatus("Donne un titre à ton dessin.");
      return;
    }
    setIsPublishing(true);
    setStatus("");
    setAlreadySubmitted(false);
    setNeedsSignIn(false);
    try {
      const image = await canvasRef.current.exportImage();
      if (!image) throw new Error("IMAGE_EXPORT_FAILED");
      const form = new FormData();
      form.append("title", title.trim());
      form.append("image", image, "dessin.png");
      if (boardId) {
        await apiRequest(`/api/drawings/rounds/${boardId}/submission`, { method: "POST", body: form });
        navigate(`/results/${boardId}`);
        return;
      }
      const published = await apiRequest("/api/drawings", { method: "POST", body: form });
      if (challengeDay) {
        await enterChallenge(published);
      } else {
        forgetDraft();
        navigate("/gallery", { state: { reward: rewardFrom({ badges: published.newBadges }) } });
      }
    } catch (error) {
      if (error.message === "ALREADY_PUBLISHED") {
        if (keepsDraft) forgetDraft();
        navigate("/gallery");
        return;
      }
      showError(error.message, "L'envoi du dessin a échoué. Vérifie ta connexion puis réessaie.");
    } finally {
      setIsPublishing(false);
    }
  };

  const heading = boardId ? "À toi de dessiner !" : challengeDay ? "Défi du jour" : null;

  return (
    <main className="drawing-page">
      <div className="drawing-page-content">
        {heading && (
          <header className="text-center lg:-order-2">
            <h1 className="multiplayer-drawing-title">{heading}</h1>
            {theme && (
              <p className="m-0 font-['Caveat'] text-3xl text-gray-600">
                {boardId ? "Thème : " : ""}
                <strong className="text-gray-800">{theme}</strong>
              </p>
            )}
          </header>
        )}
        <DrawingCanvas ref={canvasRef} players={[{ id: 1, name: "me" }]} myId={1} onChange={saveDrawing} />
        {/* On a computer the canvas is taller than the screen: the form goes
            above it, so the publish button shows without scrolling */}
        <form className="drawing-publish lg:-order-1" onSubmit={publishDrawing}>
          <label htmlFor="drawing-title">Titre du dessin</label>
          <div className="drawing-publish-row">
            <input
              id="drawing-title"
              value={title}
              onChange={(event) => changeTitle(event.target.value)}
              maxLength={100}
              placeholder="Mon dessin"
            />
            <button type="submit" disabled={isPublishing}>
              {isPublishing
                ? (boardId ? "Envoi..." : "Publication...")
                : (boardId ? "Terminer le dessin" : challengeDay ? "Participer" : "Publier")}
            </button>
          </div>
          {status && (
            <p role="status">
              {status}
              {alreadySubmitted && <> <Link to={`/results/${boardId}`}>Voir les résultats.</Link></>}
              {challengeDay && <> <Link to="/challenge">Voir le défi du jour.</Link></>}
              {/* Signing in comes back to this page. A free drawing is kept meanwhile */}
              {needsSignIn && <> <Link to={withNext("/signin", location.pathname + location.search)}>Se connecter</Link></>}
              {needsSignIn && keepsDraft && " Ton dessin t'attendra ici."}
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
