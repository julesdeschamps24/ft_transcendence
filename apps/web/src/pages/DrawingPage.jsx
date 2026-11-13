import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import DrawingCanvas from "../components/drawing/DrawingCanvas";
import { apiRequest } from "../lib/api";
import "./DrawingPage.css";

export default function DrawingPage() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  const publishDrawing = async (event) => {
    event.preventDefault();
    if (!title.trim()) {
      setStatus("Donne un titre à ton dessin.");
      return;
    }
    setIsPublishing(true);
    setStatus("");
    try {
      const image = await canvasRef.current.exportImage();
      if (!image) throw new Error("IMAGE_EXPORT_FAILED");
      const form = new FormData();
      form.append("title", title.trim());
      form.append("image", image, "dessin.png");
      await apiRequest("/api/drawings", { method: "POST", body: form });
      navigate("/draw");
    } catch (error) {
      setStatus(error.message === "UNAUTHENTICATED"
        ? "Connecte-toi pour publier un dessin."
        : "La publication a échoué.");
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <main className="drawing-page">
      <div className="drawing-page-content">
        <DrawingCanvas ref={canvasRef} players={[{ id: 1, name: "me" }]} myId={1} />
        <form className="drawing-publish" onSubmit={publishDrawing}>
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
              {isPublishing ? "Publication..." : "Publier"}
            </button>
          </div>
          {status && <p role="status">{status}</p>}
        </form>
      </div>
    </main>
  );
}