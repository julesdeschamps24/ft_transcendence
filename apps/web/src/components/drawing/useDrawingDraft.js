import { useEffect, useState } from "react";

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

export function forgetDraft() {
  sessionStorage.removeItem(DRAFT_IMAGE);
  sessionStorage.removeItem(DRAFT_TITLE);
}

export function useDrawingDraft(keepsDraft, canvasRef, setStatus) {
    const [title, setTitle] = useState(() => (keepsDraft ? sessionStorage.getItem(DRAFT_TITLE) ?? "" : ""));

    useEffect(() => {
        if (!keepsDraft) return;
        const image = sessionStorage.getItem(DRAFT_IMAGE);
        if (!image) return;
        canvasRef.current.loadDataURL(image).catch(() => {
        sessionStorage.removeItem(DRAFT_IMAGE);
        setStatus("Ton dessin précédent n'a pas pu être rechargé.");
        });
    }, [keepsDraft, canvasRef, setStatus]);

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

  return { title, changeTitle, saveDrawing };
}