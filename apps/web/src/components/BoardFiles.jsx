import { useEffect, useState } from "react";
import { request, uploadForm } from "../lib/api.js";
import {
  errorMessage,
  formatDate,
  formatSize,
  NETWORK_ERROR,
} from "../lib/messages.js";
import FilePicker from "./upload/FilePicker.jsx";
import UploadProgress from "./upload/UploadProgress.jsx";
import "./BoardFiles.css";

// Same rules as the API (apps/api/src/storage.js)
const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

// The files attached to a board: attach, open, delete. Made to sit in the
// board's page: give it the board's id, its creator's id, and who is
// signed in.
export default function BoardFiles({ boardId, ownerId, me }) {
  const [files, setFiles] = useState([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await request(`/api/boards/${boardId}/files`);
        if (!active) return;
        if (res.status !== 200) {
          setLoadError(errorMessage(res));
          return;
        }
        setFiles(res.body.files);
      } catch {
        if (active) setLoadError(NETWORK_ERROR);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [boardId]);

  return (
    <section className="board-files" aria-labelledby="board-files-title">
      <h2 id="board-files-title">Fichiers du tableau</h2>
      <AttachForm
        boardId={boardId}
        onAttached={(file) => setFiles((current) => [file, ...current])}
      />
      {loadError && (
        <p className="board-files-error" role="alert">
          {loadError}
        </p>
      )}
      {files.length === 0 && !loadError ? (
        <p className="board-files-empty">
          Aucun fichier pour l'instant : images de référence, brief en PDF...
        </p>
      ) : (
        <ul className="board-files-list">
          {files.map((file) => (
            <FileRow
              key={file.id}
              file={file}
              canDelete={file.uploaderId === me.id || ownerId === me.id}
              onDeleted={(id) =>
                setFiles((current) => current.filter((f) => f.id !== id))
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function AttachForm({ boardId, onAttached }) {
  const [file, setFile] = useState(null);
  // null when nothing is being sent, otherwise from 0 to 1
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file) {
      setError("Choisissez un fichier.");
      return;
    }
    const form = new FormData();
    form.append("file", file);
    setError("");
    setProgress(0);
    try {
      const res = await uploadForm(
        `/api/boards/${boardId}/files`,
        form,
        setProgress,
      );
      if (res.status === 201) {
        onAttached(res.body.file);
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
    <form className="board-files-form" onSubmit={handleSubmit} noValidate>
      <FilePicker
        id={`board-file-${boardId}`}
        label="Joindre un fichier"
        types={FILE_TYPES}
        maxBytes={MAX_FILE_BYTES}
        file={file}
        onChange={setFile}
      />
      {sending && <UploadProgress value={progress} />}
      {error && (
        <p className="board-files-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending}>
        {sending ? "Envoi..." : "Joindre"}
      </button>
    </form>
  );
}

// One file: an image shows itself, a PDF opens in a new tab. Deleted in two
// clicks, so a slip does nothing.
function FileRow({ file, canDelete, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const isImage = file.mimeType.startsWith("image/");

  async function handleDelete() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    try {
      const res = await request(file.contentUrl.replace(/\/content$/, ""), {
        method: "DELETE",
      });
      if (res.status === 204) {
        onDeleted(file.id);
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
    <li className="board-file">
      <a
        className="board-file-preview"
        href={file.contentUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Ouvrir ${file.name}`}
      >
        {isImage ? (
          <img src={file.contentUrl} alt="" loading="lazy" />
        ) : (
          <span>PDF</span>
        )}
      </a>
      <div className="board-file-info">
        <a href={file.contentUrl} target="_blank" rel="noopener noreferrer">
          {file.name}
        </a>
        <p>
          {formatSize(file.size)} ·{" "}
          {file.uploader.displayUsername ?? file.uploader.username} ·{" "}
          {formatDate(file.createdAt)}
        </p>
        {error && (
          <p className="board-files-error" role="alert">
            {error}
          </p>
        )}
      </div>
      {canDelete && (
        <button
          className={`board-file-delete${confirming ? " is-confirming" : ""}`}
          type="button"
          onClick={handleDelete}
          onBlur={() => setConfirming(false)}
        >
          {confirming ? "Confirmer" : "Supprimer"}
        </button>
      )}
    </li>
  );
}
