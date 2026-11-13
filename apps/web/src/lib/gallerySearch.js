// The gallery's search lives in the page address (/gallery?q=chat&sort=title):
// a search can be shared, and the browser's back button goes back to the
// previous one.

export const SORTS = {
  recent: "Les plus récents",
  oldest: "Les plus anciens",
  title: "Titre, de A à Z",
  title_desc: "Titre, de Z à A",
};

const TEXT_FIELDS = ["q", "author"];
const DATE_FIELDS = ["from", "to"];
// What a date field gives: 2026-11-09
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// The filters, read from the address. Anything odd in it (a typo, an old
// link) falls back to "no filter" rather than breaking the page.
export function readFilters(searchParams) {
  const sort = searchParams.get("sort");
  const filters = { sort: Object.hasOwn(SORTS, sort) ? sort : "recent" };
  for (const field of TEXT_FIELDS) {
    filters[field] = searchParams.get(field) ?? "";
  }
  for (const field of DATE_FIELDS) {
    const day = searchParams.get(field) ?? "";
    filters[field] = DAY.test(day) ? day : "";
  }
  return filters;
}

// Back into the address: empty fields and the default sort are left out
export function writeFilters(filters) {
  const params = {};
  for (const field of [...TEXT_FIELDS, ...DATE_FIELDS]) {
    const value = filters[field].trim();
    if (value) {
      params[field] = value;
    }
  }
  if (filters.sort !== "recent") {
    params.sort = filters.sort;
  }
  return params;
}

export function isFiltered(filters) {
  return [...TEXT_FIELDS, ...DATE_FIELDS].some((f) => filters[f].trim());
}

// The query for GET /api/drawings. A day chosen by the user covers that
// whole day, in the user's own time zone.
export function apiParams(filters, { limit, cursor }) {
  const params = new URLSearchParams(writeFilters(filters));
  if (filters.from) {
    params.set("from", new Date(`${filters.from}T00:00:00`).toISOString());
  }
  if (filters.to) {
    params.set("to", new Date(`${filters.to}T23:59:59.999`).toISOString());
  }
  params.set("limit", String(limit));
  if (cursor) {
    params.set("cursor", cursor);
  }
  return params;
}
