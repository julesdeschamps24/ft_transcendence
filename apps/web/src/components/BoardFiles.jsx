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
    <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white px-7 py-6 font-hand text-gray-500 shadow-[5px_6px_0_#e5e7eb] max-sm:px-4 max-sm:py-5" aria-labelledby="board-files-title">
      <h2 id="board-files-title" className="m-0 text-[32px] text-gray-600">Fichiers du salon</h2>
      <AttachForm
        boardId={boardId}
        onAttached={(file) => setFiles((current) => [file, ...current])}
      />
      {loadError && (
        <p className="m-0 font-sans text-[13px] text-red-600" role="alert">
          {loadError}
        </p>
      )}
      {files.length === 0 && !loadError ? (
        <p className="m-0 text-[22px]">
          Aucun fichier pour l'instant : images de référence, brief en PDF...
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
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
      setError("Choisis un fichier.");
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
    <form className="flex flex-col gap-2.5" onSubmit={handleSubmit} noValidate>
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
        <p className="m-0 font-sans text-[13px] text-red-600" role="alert">
          {error}
        </p>
      )}
      <button className="cursor-pointer self-start rounded-[10px] border-0 bg-blue-600 px-[18px] py-2 font-hand text-[22px] font-bold text-white shadow-[3px_4px_0_#bfdbfe] disabled:cursor-progress disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800" type="submit" disabled={sending}>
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
    <li className="flex items-center gap-3.5 rounded-xl border border-gray-200 p-2.5 max-[600px]:flex-wrap">
      <a
        className="flex h-[60px] w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 text-[22px] font-bold text-gray-600 no-underline"
        href={file.contentUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Ouvrir ${file.name}`}
      >
        {isImage ? (
          <img className="h-full w-full object-contain" src={file.contentUrl} alt="" loading="lazy" />
        ) : (
          <span>PDF</span>
        )}
      </a>
      <div className="min-w-0 flex-1">
        <a className="wrap-anywhere text-[22px] text-blue-600" href={file.contentUrl} target="_blank" rel="noopener noreferrer">
          {file.name}
        </a>
        <p className="mt-0.5 mb-0 font-sans text-[13px]">
          {formatSize(file.size)} ·{" "}
          {file.uploader.displayUsername ?? file.uploader.username} ·{" "}
          {formatDate(file.createdAt)}
        </p>
        {error && (
          <p className="m-0 font-sans text-[13px] text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
      {canDelete && (
        <button
          className={`cursor-pointer self-center rounded-lg border px-3 py-1 text-xl shadow-none ${confirming ? "border-red-600 bg-red-600 text-white" : "border-gray-300 bg-white text-gray-500"}`}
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
