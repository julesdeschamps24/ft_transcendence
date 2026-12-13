import { useEffect, useState } from "react";
import { Link } from "react-router";
import FilePicker from "../components/upload/FilePicker.jsx";
import UploadProgress from "../components/upload/UploadProgress.jsx";
import { request, uploadForm } from "../lib/api.js";
import { errorMessage, formatDate, NETWORK_ERROR } from "../lib/messages.js";
import thumbIcon from "../imgs/pouce.png";
import "./GalleryPage.css";

// Same rules as the API (apps/api/src/storage.js)
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const PAGE_SIZE = 12;

// The gallery: every published drawing, the newest first, and a form to
// publish an image
export default function GalleryPage() {
  // undefined while loading, null when nobody is signed in
  const [me, setMe] = useState(undefined);
  const [drawings, setDrawings] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [listError, setListError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    // The page may be left before the answers arrive
    let active = true;
    async function load() {
      try {
        // Answers 200 with null when nobody is signed in, where /api/me
        // answers 401: Chrome would show that 401 as a console error
        const session = await request("/api/auth/get-session");
        if (!active) return;
        if (!session.body?.user) {
          setMe(null);
          return;
        }
        setMe(session.body.user);
        const page = await request(`/api/drawings?limit=${PAGE_SIZE}`);
        if (!active) return;
        if (page.status !== 200) {
          setListError(errorMessage(page));
          return;
        }
        setDrawings(page.body.drawings);
        setNextCursor(page.body.nextCursor);
      } catch {
        if (active) setListError(NETWORK_ERROR);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await request(
        `/api/drawings?limit=${PAGE_SIZE}&cursor=${nextCursor}`,
      );
      if (page.status !== 200) {
        setListError(errorMessage(page));
        return;
      }
      setDrawings((current) => [...current, ...page.body.drawings]);
      setNextCursor(page.body.nextCursor);
    } catch {
      setListError(NETWORK_ERROR);
    } finally {
      setLoadingMore(false);
    }
  }

  function handleDeleted(id) {
    setDrawings((current) => current.filter((d) => d.id !== id));
  }

  if (me === undefined) {
    return <main className="gallery" aria-busy="true" />;
  }

  if (me === null) {
    return (
      <main className="gallery">
        <p className="gallery-kicker">Galerie</p>
        <h1>Les dessins de tout le monde</h1>
        <p className="gallery-empty">
          <Link to="/signin">Connectez-vous</Link> pour voir et publier des
          dessins.
        </p>
      </main>
    );
  }

  return (
    <main className="gallery">
      <p className="gallery-kicker">Galerie</p>
      <h1>Les dessins de tout le monde</h1>

      <PublishForm
        onPublished={(drawing) => setDrawings((d) => [drawing, ...d])}
      />

      {listError && (
        <p className="gallery-error" role="alert">
          {listError}
        </p>
      )}

      {drawings.length === 0 && !listError ? (
        <p className="gallery-empty">
          Aucun dessin publié pour l'instant. Soyez le premier !
        </p>
      ) : (
        <ul className="gallery-grid">
          {drawings.map((drawing) => (
            <DrawingCard
              key={drawing.id}
              drawing={drawing}
              mine={drawing.authorId === me.id}
              onDeleted={handleDeleted}
            />
          ))}
        </ul>
      )}

      {nextCursor && (
        <button
          className="gallery-more"
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
        >
          {loadingMore ? "Chargement..." : "Voir plus"}
        </button>
      )}
    </main>
  );
}

// Publishes an image: a title and a file, checked before sending
function PublishForm({ onPublished }) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  // null when nothing is being sent, otherwise from 0 to 1
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Donnez un titre à votre dessin.");
      return;
    }
    if (!file) {
      setError("Choisissez une image.");
      return;
    }
    const form = new FormData();
    form.append("title", trimmed);
    form.append("image", file);
    setError("");
    setProgress(0);
    try {
      const res = await uploadForm("/api/drawings", form, setProgress);
      if (res.status === 201) {
        onPublished(res.body.drawing);
        setTitle("");
        setFile(null);
      } else {
        setError(errorMessage(res));
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setProgress(null);
    }
  }

  const sending = progress !== null;

  return (
    <form className="gallery-publish" onSubmit={handleSubmit} noValidate>
      <h2>Publier un dessin</h2>
      <label htmlFor="drawing-title">Titre</label>
      <input
        id="drawing-title"
        type="text"
        value={title}
        maxLength={100}
        required
        onChange={(event) => setTitle(event.target.value)}
        disabled={sending}
      />
      <FilePicker
        id="drawing-image"
        label="Image"
        types={IMAGE_TYPES}
        maxBytes={MAX_IMAGE_BYTES}
        file={file}
        onChange={setFile}
      />
      {sending && <UploadProgress value={progress} />}
      {error && (
        <p className="gallery-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending}>
        {sending ? "Envoi..." : "Publier"}
      </button>
    </form>
  );
}

// One drawing. Everyone votes for it; its author deletes it in two clicks,
// so a slip does nothing.
function DrawingCard({ drawing, mine, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [votes, setVotes] = useState({
    voteCount: drawing.voteCount,
    hasVoted: drawing.hasVoted,
  });
  const [voting, setVoting] = useState(false);

  // The API answers with the new count: { voteCount, hasVoted }
  async function toggleVote() {
    setVoting(true);
    setError("");
    try {
      const res = await request(`/api/drawings/${drawing.id}/vote`, {
        method: votes.hasVoted ? "DELETE" : "POST",
      });
      if (res.status === 200) {
        setVotes(res.body);
      } else {
        setError(errorMessage(res));
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setVoting(false);
    }
  }

  async function handleDelete() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    try {
      const res = await request(`/api/drawings/${drawing.id}`, {
        method: "DELETE",
      });
      if (res.status === 204) {
        onDeleted(drawing.id);
      } else {
        setError(errorMessage(res));
        setConfirming(false);
      }
    } catch {
      setError(NETWORK_ERROR);
      setConfirming(false);
    }
  }

  return (
    <li className="gallery-card">
      <img src={drawing.imageUrl} alt={drawing.title} loading="lazy" />
      <h3>{drawing.title}</h3>
      <p className="gallery-card-meta">
        {drawing.author.displayUsername ?? drawing.author.username} ·{" "}
        {formatDate(drawing.createdAt)}
      </p>
      <button
        className={`gallery-card-vote${votes.hasVoted ? " is-voted" : ""}`}
        type="button"
        onClick={toggleVote}
        disabled={voting}
        aria-pressed={votes.hasVoted}
        aria-label={`${votes.hasVoted ? "Retirer mon vote" : "Voter"}, ${votes.voteCount} votes`}
      >
        <img src={thumbIcon} alt="" />
        <span>{votes.voteCount}</span>
      </button>
      {mine && (
        <button
          className={`gallery-card-delete${confirming ? " is-confirming" : ""}`}
          type="button"
          onClick={handleDelete}
          onBlur={() => setConfirming(false)}
        >
          {confirming ? "Confirmer la suppression" : "Supprimer"}
        </button>
      )}
      {error && (
        <p className="gallery-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
