// The game's days follow the time in France: a day runs from midnight to
// midnight in Paris, whatever the time zone of the server (UTC in Docker)
// or of the player. A day is written "2026-11-12".

const TIME_ZONE = "Europe/Paris";

const parisClock = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  // 0 to 23: some engines would write midnight "24"
  hourCycle: "h23",
});

// What a clock in Paris shows at this moment, as numbers
function parisTime(date) {
  const parts = {};
  for (const { type, value } of parisClock.formatToParts(date)) {
    parts[type] = Number(value);
  }
  return parts;
}

// The day in France at this moment
export function dayOf(date = new Date()) {
  const { year, month, day } = parisTime(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// addDays("2026-11-12", -1) is "2026-11-11". Calendar only: no time zone,
// no change of hour to worry about.
export function addDays(day, count) {
  const date = toDate(day);
  date.setUTCDate(date.getUTCDate() + count);
  return fromDate(date);
}

// The moment a day ends, as a Date: the next midnight in Paris
export function dayEnd(day) {
  // Midnight UTC at the start of the next day, moved back by how far Paris
  // is ahead of UTC at that moment (1 hour in winter, 2 in summer). The
  // clocks change later in the night, at 1:00 UTC: midnight in Paris has
  // the same lead.
  const utcMidnight = toDate(addDays(day, 1));
  const paris = parisTime(utcMidnight);
  const lead =
    Date.UTC(paris.year, paris.month - 1, paris.day, paris.hour, paris.minute) -
    utcMidnight.getTime();
  return new Date(utcMidnight.getTime() - lead);
}

// A day as Prisma reads and writes a DATE column: midnight UTC that day
export function toDate(day) {
  return new Date(`${day}T00:00:00Z`);
}

export function fromDate(date) {
  return date.toISOString().slice(0, 10);
}
