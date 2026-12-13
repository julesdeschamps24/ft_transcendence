import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import GallerySearch from "../components/GallerySearch.jsx";
import RewardToast from "../components/gamification/RewardToast.jsx";
import FilePicker from "../components/upload/FilePicker.jsx";
import UploadProgress from "../components/upload/UploadProgress.jsx";
import { request, uploadForm } from "../lib/api.js";
import { rewardFrom } from "../lib/badges.js";
import {
  apiParams,
  isFiltered,
  readFilters,
  writeFilters,
} from "../lib/gallerySearch.js";
import { errorMessage, formatDate, NETWORK_ERROR } from "../lib/messages.js";
import thumbIcon from "../imgs/pouce.png";
import "./GalleryPage.css";

// Same rules as the API (apps/api/src/storage.js)
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const PAGE_SIZE = 12;

// The gallery: every published drawing, searched and sorted, and a form to
// publish an image. The search sits in the address: ?q=chat&sort=title
export default function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // A string: changes only when the search does
  const searchKey = searchParams.toString();
  const filters = readFilters(searchParams);

  // undefined while loading, null when nobody is signed in
  const [me, setMe] = useState(undefined);
  const [drawings, setDrawings] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(true);
  const [listError, setListError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  // Bumped to load the first page again, after publishing
  const [reloadKey, setReloadKey] = useState(0);
  // The badges a publication has just unlocked, shown in a notification.
  // A drawing published from the drawing page or the results of a game
  // comes with its own.
  const location = useLocation();
  const navigate = useNavigate();
  const [reward, setReward] = useState(() => location.state?.reward ?? null);
  // The search the shown drawings belong to: a "Voir plus" answering after
  // a new search must not add its drawings to the new results
  const shownSearch = useRef(searchKey);

  // Shown once: a reload of the page does not show the reward again
  useEffect(() => {
    if (location.state?.reward) {
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: null,
      });
    }
  }, [location, navigate]);

  useEffect(() => {
    // The page may be left before the answer arrives
    let active = true;
    async function load() {
      try {
        // Answers 200 with null when nobody is signed in, where /api/me
        // answers 401: Chrome would show that 401 as a console error
        const session = await request("/api/auth/get-session");
        if (active) setMe(session.body?.user ?? null);
      } catch {
        if (active) {
          setMe(null);
          setListError(NETWORK_ERROR);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const signedIn = Boolean(me);

  // The first page, for each new search
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    async function search() {
      setSearching(true);
      try {
        const params = apiParams(readFilters(new URLSearchParams(searchKey)), {
          limit: PAGE_SIZE,
        });
        const page = await request(`/api/drawings?${params}`);
        if (!active) return;
        shownSearch.current = searchKey;
        if (page.status !== 200) {
          setListError(errorMessage(page));
          setDrawings([]);
          setNextCursor(null);
          setTotal(0);
          return;
        }
        setListError("");
        setDrawings(page.body.drawings);
        setNextCursor(page.body.nextCursor);
        setTotal(page.body.total);
      } catch {
        if (active) setListError(NETWORK_ERROR);
      } finally {
        if (active) setSearching(false);
      }
    }
    search();
    return () => {
      active = false;
    };
  }, [signedIn, searchKey, reloadKey]);

  async function loadMore() {
    const forSearch = searchKey;
    setLoadingMore(true);
    try {
      const params = apiParams(filters, {
        limit: PAGE_SIZE,
        cursor: nextCursor,
      });
      const page = await request(`/api/drawings?${params}`);
      if (shownSearch.current !== forSearch) return;
      if (page.status !== 200) {
        setListError(errorMessage(page));
        return;
      }
      setDrawings((current) => [...current, ...page.body.drawings]);
      setNextCursor(page.body.nextCursor);
      setTotal(page.body.total);
    } catch {
      setListError(NETWORK_ERROR);
    } finally {
      setLoadingMore(false);
    }
  }

  function search(next) {
    setSearchParams(writeFilters(next));
  }

  function handleDeleted(id) {
    setDrawings((current) => current.filter((d) => d.id !== id));
    setTotal((current) => current - 1);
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
          <Link to="/signin">Connecte-toi</Link> pour voir et publier des
          dessins.
        </p>
      </main>
    );
  }

  const filtered = isFiltered(filters);

  return (
    <main className="gallery">
      <p className="gallery-kicker">Galerie</p>
      <h1>Les dessins de tout le monde</h1>

      <PublishForm
        onPublished={(drawing, newBadges) => {
          setReloadKey((k) => k + 1);
          setReward(rewardFrom({ badges: newBadges }));
        }}
      />

      <GallerySearch
        key={searchKey}
        filters={filters}
        myUsername={me.username}
        onSearch={search}
      />

      {listError && (
        <p className="gallery-error" role="alert">
          {listError}
        </p>
      )}

      {/* No count next to an error: "0 dessin" would be wrong */}
      <p className="gallery-count" aria-live="polite" hidden={!!listError}>
        {searching
          ? "Recherche..."
          : `${total} dessin${total > 1 ? "s" : ""}${filtered ? ` trouvé${total > 1 ? "s" : ""}` : ""}`}
      </p>

      {!searching && drawings.length === 0 && !listError ? (
        <p className="gallery-empty">
          {filtered
            ? "Aucun dessin ne correspond à cette recherche."
            : "Aucun dessin publié pour l'instant. Sois le premier !"}
        </p>
      ) : (
        <ul className="gallery-grid" aria-busy={searching}>
          {drawings.map((drawing) => (
            <DrawingCard
              key={drawing.id}
              drawing={drawing}
              mine={drawing.authorId === me.id}
              onDeleted={handleDeleted}
              onAuthor={(username) => search({ ...filters, author: username })}
            />
          ))}
        </ul>
      )}

      {nextCursor && !searching && (
        <button
          className="gallery-more"
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
        >
          {loadingMore ? "Chargement..." : "Voir plus"}
        </button>
      )}

      <RewardToast reward={reward} onClose={() => setReward(null)} />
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
      setError("Donne un titre à ton dessin.");
      return;
    }
    if (!file) {
      setError("Choisis une image.");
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
        onPublished(res.body.drawing, res.body.newBadges ?? []);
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

// One drawing. Everyone but its author votes for it, as in a game; its
// author deletes it in two clicks, so a slip does nothing.
function DrawingCard({ drawing, mine, onDeleted, onAuthor }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [votes, setVotes] = useState({
    voteCount: drawing.voteCount,
    hasVoted: drawing.hasVoted,
  });
  const [voting, setVoting] = useState(false);
  const voteCount = `${votes.voteCount} vote${votes.voteCount > 1 ? "s" : ""}`;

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
        {/* Shows every drawing of this author */}
        <button
          className="gallery-card-author"
          type="button"
          onClick={() => onAuthor(drawing.author.username)}
          title="Voir ses dessins"
        >
          {drawing.author.displayUsername ?? drawing.author.username}
        </button>{" "}
        · {formatDate(drawing.createdAt)}
      </p>
      <button
        className={`gallery-card-vote${votes.hasVoted ? " is-voted" : ""} disabled:cursor-default disabled:opacity-60`}
        type="button"
        onClick={toggleVote}
        disabled={voting || mine}
        title={mine ? "Tu ne peux pas voter pour ton dessin" : undefined}
        aria-pressed={mine ? undefined : votes.hasVoted}
        aria-label={
          mine
            ? voteCount
            : `${votes.hasVoted ? "Retirer mon vote" : "Voter"}, ${voteCount}`
        }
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
