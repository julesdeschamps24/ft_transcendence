import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import DrawingCanvas from "../components/drawing/DrawingCanvas";
import { apiRequest } from "../lib/api";
import "./DrawingPage.css";

export default function DrawingPage() {
  const navigate = useNavigate();
  const { boardId } = useParams();
  const canvasRef = useRef(null);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);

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
      } else {
        await apiRequest("/api/drawings", { method: "POST", body: form });
        navigate("/gallery");
      }
    } catch (error) {
      if (error.message === "ALREADY_SUBMITTED") {
        setAlreadySubmitted(true);
        setStatus("Ce compte a déjà envoyé son dessin. Chaque joueur ne peut envoyer qu'un dessin par partie. Pour le deuxième joueur, connecte-toi avec son compte dans une fenêtre privée ou un autre profil de navigateur.");
        return;
      }
      const messages = {
        UNAUTHENTICATED: "Connecte-toi pour enregistrer ton dessin.",
        NOT_A_GAME_PARTICIPANT: "Tu ne fais pas partie de cette partie.",
        BOARD_NOT_FOUND: "Ce salon n'existe plus.",
        FILE_TOO_LARGE: "L'image est trop volumineuse. Essaie un dessin plus simple.",
      };
      if (error.message === "UNAUTHENTICATED") setNeedsSignIn(true);
      if (error.message === "ALREADY_PUBLISHED") {
        navigate("/gallery");
        return;
      }
      setStatus(messages[error.message] ?? "L'envoi du dessin a échoué. Vérifie ta connexion puis réessaie.");
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <main className="drawing-page">
      <div className="drawing-page-content">
        {boardId && <h1 className="multiplayer-drawing-title lg:-order-2">À toi de dessiner !</h1>}
        <DrawingCanvas ref={canvasRef} players={[{ id: 1, name: "me" }]} myId={1} />
        {/* On a computer the canvas is taller than the screen: the form goes
            above it, so the publish button shows without scrolling */}
        <form className="drawing-publish lg:-order-1" onSubmit={publishDrawing}>
          <label htmlFor="drawing-title">Titre du dessin</label>
          <div className="drawing-publish-row">
            <input
              id="drawing-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              placeholder="Mon dessin"
            />
            <button type="submit" disabled={isPublishing}>
              {isPublishing ? (boardId ? "Envoi..." : "Publication...") : (boardId ? "Terminer le dessin" : "Publier")}
            </button>
          </div>
          {status && (
            <p role="status">
              {status}
              {alreadySubmitted && <> <Link to={`/results/${boardId}`}>Voir les résultats.</Link></>}
              {/* A new tab: the drawing stays on this one, ready to publish once signed in */}
              {needsSignIn && <> <Link to="/signin" target="_blank" rel="noopener">Se connecter</Link></>}
            </p>
          )}
        </form>
      </div>
    </main>
  );
}