import { useState } from "react";
import { formatSize } from "../../lib/messages.js";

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
    <div className="flex flex-col gap-1.5">
      <span className="text-[23px] font-semibold">{label}</span>
      <label className="w-fit cursor-pointer self-start rounded-[10px] border border-gray-300 bg-white px-4 py-1.5 text-[22px] text-gray-600 shadow-[3px_4px_0_#e5e7eb] hover:outline-2 hover:outline-blue-200 has-[+input:focus-visible]:outline-2 has-[+input:focus-visible]:outline-blue-200" htmlFor={id}>
        Choisir un fichier
      </label>
      {/* A new input once the file is cleared, so it forgets the old choice */}
      <input
        key={file ? "chosen" : "empty"}
        id={id}
        className="absolute h-px w-px opacity-0"
        type="file"
        accept={types.join(",")}
        onChange={handleChange}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="m-0 font-sans text-[13px] text-gray-400">
        {types.map((t) => TYPE_NAMES[t]).join(", ")}, {formatSize(maxBytes)} au
        plus
      </p>
      {file && (
        <div className="flex items-center gap-3 break-words font-sans text-sm text-gray-600">
          {previewUrl ? (
            <img className="h-[72px] w-24 rounded-lg border border-gray-200 bg-white object-contain" src={previewUrl} alt="Aperçu du fichier choisi" />
          ) : (
            <span className="flex h-[72px] w-24 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-100 font-bold">{TYPE_NAMES[file.type]}</span>
          )}
          <span>
            {file.name} · {formatSize(file.size)}
          </span>
        </div>
      )}
      {error && (
        <p className="m-0 font-sans text-[13px] text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
