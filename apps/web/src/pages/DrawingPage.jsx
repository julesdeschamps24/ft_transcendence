import { forgetDraft, useDrawingDraft } from "../components/drawing/useDrawingDraft.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import DrawingCanvas from "../components/drawing/DrawingCanvas";
import { apiRequest } from "../lib/api";
import { rewardFrom } from "../lib/badges.js";
import { withNext } from "../lib/next.js";

const ERRORS = {
  UNAUTHENTICATED: "Connecte-toi pour enregistrer ton dessin.",
  NOT_A_GAME_PARTICIPANT: "Tu ne fais pas partie de cette partie.",
  BOARD_NOT_FOUND: "Ce salon n'existe plus.",
  FILE_TOO_LARGE: "L'image est trop volumineuse. Essaie un dessin plus simple.",
  ALREADY_SUBMITTED: "Tu as déjà envoyé ton dessin pour cette partie.",
  ALREADY_ENTERED: "Tu as déjà participé au défi d'aujourd'hui.",
  CHALLENGE_CLOSED: "Ce défi est terminé.",
};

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
  const [status, setStatus] = useState("");
  const { title, changeTitle, saveDrawing } = useDrawingDraft(keepsDraft, canvasRef, setStatus);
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
    <main className="box-border flex w-full justify-center bg-[#f7f7f8] px-2.5 pt-4 pb-7 sm:px-6 sm:pt-[26px] sm:pb-11">
      <div className="flex w-full max-w-[1180px] flex-col items-center gap-[18px]">
        {heading && (
          <header className="text-center lg:-order-2">
            <h1 className="m-0 font-hand text-[clamp(32px,5vw,46px)] text-gray-600">{heading}</h1>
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
        <form className="box-border w-full max-w-[820px] rounded-xl border border-gray-200 bg-white px-[18px] py-3.5 shadow-[0_5px_16px_rgb(15_23_42_/_7%)] lg:-order-1" onSubmit={publishDrawing}>
          <label className="mb-[7px] block text-sm font-bold text-gray-600" htmlFor="drawing-title">Titre du dessin</label>
          <div className="flex gap-2.5">
            <input
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 font-[inherit] focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
              id="drawing-title"
              value={title}
              onChange={(event) => changeTitle(event.target.value)}
              maxLength={100}
              placeholder="Mon dessin"
            />
            <button className="cursor-pointer rounded-lg border-0 bg-blue-600 px-5 py-2.5 font-bold text-white disabled:cursor-wait disabled:opacity-65" type="submit" disabled={isPublishing}>
              {isPublishing
                ? (boardId ? "Envoi..." : "Publication...")
                : (boardId ? "Terminer le dessin" : challengeDay ? "Participer" : "Publier")}
            </button>
          </div>
          {status && (
            <p className="mt-2 mb-0 text-sm text-gray-600" role="status">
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
