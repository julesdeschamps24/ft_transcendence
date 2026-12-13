import { useState } from "react";
import { formatSize } from "../../lib/messages.js";
import "./FilePicker.css";

const TYPE_NAMES = {
  "image/png": "PNG",
  "image/jpeg": "JPEG",
  "image/webp": "WebP",
  "application/pdf": "PDF",
};

// Picks one file and checks it before anything is sent: its type among
// `types`, its size under `maxBytes`. The server checks again, by content.
// Shows the chosen image, or the name of a PDF.
// The parent keeps the file: onChange(file), or onChange(null) when the
// choice is refused or cleared.
export default function FilePicker({
  id,
  label,
  types,
  maxBytes,
  file,
  onChange,
}) {
  const [error, setError] = useState("");
  // Preview of the last image chosen, as a data: URL
  const [preview, setPreview] = useState({ file: null, url: null });

  function handleChange(event) {
    const chosen = event.target.files[0] ?? null;
    if (chosen && !types.includes(chosen.type)) {
      setError(
        `Format refusé. Acceptés : ${types.map((t) => TYPE_NAMES[t]).join(", ")}.`,
      );
      onChange(null);
      return;
    }
    if (chosen && chosen.size > maxBytes) {
      setError(`Fichier trop lourd : ${formatSize(maxBytes)} au plus.`);
      onChange(null);
      return;
    }
    setError("");
    onChange(chosen);
    if (chosen?.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setPreview({ file: chosen, url: reader.result });
      reader.readAsDataURL(chosen);
    }
  }

  // Only the preview of the file chosen now: none once the parent clears it
  const previewUrl = file && preview.file === file ? preview.url : null;

  return (
    <div className="file-picker">
      <span className="file-picker-label">{label}</span>
      <label className="file-picker-button" htmlFor={id}>
        Choisir un fichier
      </label>
      {/* A new input once the file is cleared, so it forgets the old choice */}
      <input
        key={file ? "chosen" : "empty"}
        id={id}
        className="file-picker-input"
        type="file"
        accept={types.join(",")}
        onChange={handleChange}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="file-picker-hint">
        {types.map((t) => TYPE_NAMES[t]).join(", ")}, {formatSize(maxBytes)} au
        plus
      </p>
      {file && (
        <div className="file-picker-chosen">
          {previewUrl ? (
            <img src={previewUrl} alt="Aperçu du fichier choisi" />
          ) : (
            <span className="file-picker-type">{TYPE_NAMES[file.type]}</span>
          )}
          <span>
            {file.name} · {formatSize(file.size)}
          </span>
        </div>
      )}
      {error && (
        <p className="file-picker-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
