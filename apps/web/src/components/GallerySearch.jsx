import { useState } from "react";
import { isFiltered, SORTS } from "../lib/gallerySearch.js";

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
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white px-[22px] py-[18px] shadow-[5px_6px_0_#e5e7eb]"
      role="search"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="flex flex-wrap gap-x-4 gap-y-3">
        <label className="flex min-w-0 flex-[2_1_140px] flex-col gap-1 text-[21px] font-semibold">
          Titre
          <input
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-[7px] font-sans text-base text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
            type="search"
            value={draft.q}
            maxLength={100}
            placeholder="chat, coucher de soleil..."
            onChange={(event) => set("q", event.target.value)}
          />
        </label>
        <label className="flex min-w-0 flex-[1_1_140px] flex-col gap-1 text-[21px] font-semibold">
          Auteur
          <input
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-[7px] font-sans text-base text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
            type="text"
            value={draft.author}
            maxLength={30}
            placeholder="pseudo"
            onChange={(event) => set("author", event.target.value)}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-3">
        <label className="flex min-w-0 flex-[1_1_140px] flex-col gap-1 text-[21px] font-semibold">
          Du
          <input
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-[7px] font-sans text-base text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
            type="date"
            value={draft.from}
            max={draft.to || undefined}
            onChange={(event) => set("from", event.target.value)}
          />
        </label>
        <label className="flex min-w-0 flex-[1_1_140px] flex-col gap-1 text-[21px] font-semibold">
          Au
          <input
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-[7px] font-sans text-base text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
            type="date"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(event) => set("to", event.target.value)}
          />
        </label>
        <label className="flex min-w-0 flex-[1_1_140px] flex-col gap-1 text-[21px] font-semibold">
          Trier par
          {/* A new order applies at once, like "Mes dessins" below */}
          <select
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-[7px] font-sans text-base text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className="mr-auto flex flex-[0_0_auto] flex-row items-center gap-2 text-[21px] font-semibold">
          <input
            className="h-[18px] w-[18px]"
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
        <button className="cursor-pointer rounded-[10px] border-0 bg-blue-600 px-5 py-2.5 text-2xl font-bold text-white shadow-[3px_4px_0_#bfdbfe] hover:bg-blue-700 disabled:cursor-progress disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800" type="submit">Rechercher</button>
        {(isFiltered(filters) || filters.sort !== "recent") && (
          <button
            className="cursor-pointer rounded-[10px] border border-gray-300 bg-white px-5 py-2.5 text-2xl font-bold text-gray-500 hover:bg-gray-50"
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
        <p className="m-0 font-sans text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
