import { useState } from "react";
import { isFiltered, SORTS } from "../lib/gallerySearch.js";
import "./GallerySearch.css";

// The search bar above the gallery. It edits its own copy of the filters;
// the page applies them on "Rechercher" (onSearch) and keeps them in the
// address. A new address gives a new search bar (key in the parent).
export default function GallerySearch({ filters, myUsername, onSearch }) {
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState("");

  function set(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  // Every way of searching goes through here: the button, the sort, and
  // "Mes dessins", which apply at once with what is typed so far
  function apply(next) {
    // The same rule as the API, checked here to answer right away
    if (next.from && next.to && next.from > next.to) {
      setError("La date de début doit être avant la date de fin.");
      return;
    }
    setError("");
    onSearch(next);
  }

  function handleSubmit(event) {
    event.preventDefault();
    apply(draft);
  }

  const mineOnly =
    draft.author.trim().toLowerCase() === myUsername.toLowerCase();

  return (
    <form
      className="gallery-search"
      role="search"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="gallery-search-row">
        <label className="gallery-search-wide">
          Titre
          <input
            type="search"
            value={draft.q}
            maxLength={100}
            placeholder="chat, coucher de soleil..."
            onChange={(event) => set("q", event.target.value)}
          />
        </label>
        <label>
          Auteur
          <input
            type="text"
            value={draft.author}
            maxLength={30}
            placeholder="pseudo"
            onChange={(event) => set("author", event.target.value)}
          />
        </label>
      </div>
      <div className="gallery-search-row">
        <label>
          Du
          <input
            type="date"
            value={draft.from}
            max={draft.to || undefined}
            onChange={(event) => set("from", event.target.value)}
          />
        </label>
        <label>
          Au
          <input
            type="date"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(event) => set("to", event.target.value)}
          />
        </label>
        <label>
          Trier par
          {/* A new order applies at once, like "Mes dessins" below */}
          <select
            value={draft.sort}
            onChange={(event) => apply({ ...draft, sort: event.target.value })}
          >
            {Object.entries(SORTS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="gallery-search-actions">
        <label className="gallery-search-check">
          <input
            type="checkbox"
            checked={mineOnly}
            onChange={(event) =>
              apply({
                ...draft,
                author: event.target.checked ? myUsername : "",
              })
            }
          />
          Mes dessins
        </label>
        <button type="submit">Rechercher</button>
        {(isFiltered(filters) || filters.sort !== "recent") && (
          <button
            className="gallery-search-clear"
            type="button"
            onClick={() =>
              onSearch({ q: "", author: "", from: "", to: "", sort: "recent" })
            }
          >
            Effacer les filtres
          </button>
        )}
      </div>
      {error && (
        <p className="gallery-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
