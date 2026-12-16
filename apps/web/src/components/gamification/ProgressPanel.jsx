import { BADGES, formatDays, formatRank } from "../../lib/badges.js";
import { formatDate } from "../../lib/messages.js";

// Points, rank, streaks and badges: the answer of GET /api/me/progress.
// It only shows them, the page loads them: a profile page can reuse it.
export default function ProgressPanel({ progress }) {
  return (
    <div className="flex flex-col gap-6 font-hand text-gray-500">
      <dl className="m-0 grid grid-cols-4 gap-4 max-[700px]:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3.5 text-center shadow-[5px_6px_0_#e5e7eb]">
          <dt className="text-[22px]">Points</dt>
          <dd className="m-0 text-[34px] font-bold text-gray-600">{progress.points}</dd>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3.5 text-center shadow-[5px_6px_0_#e5e7eb]">
          <dt className="text-[22px]">Rang</dt>
          <dd className="m-0 text-[34px] font-bold text-gray-600">{progress.rank ? formatRank(progress.rank) : "Non classé"}</dd>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3.5 text-center shadow-[5px_6px_0_#e5e7eb]">
          <dt className="text-[22px]">Série en cours</dt>
          <dd className="m-0 text-[34px] font-bold text-gray-600">{formatDays(progress.currentStreak)}</dd>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3.5 text-center shadow-[5px_6px_0_#e5e7eb]">
          <dt className="text-[22px]">Meilleure série</dt>
          <dd className="m-0 text-[34px] font-bold text-gray-600">{formatDays(progress.bestStreak)}</dd>
        </div>
      </dl>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4 p-0">
        {progress.badges
          // A badge added to the API but not to this page yet
          .filter((badge) => BADGES[badge.key])
          .map((badge) => (
            <BadgeCard key={badge.key} badge={badge} />
          ))}
      </ul>
    </div>
  );
}

// A badge: in color once unlocked, otherwise gray with how far it is
function BadgeCard({ badge }) {
  const { name, description } = BADGES[badge.key];
  const unlocked = badge.unlockedAt !== null;
  return (
    <li className={`flex flex-col items-center gap-1 rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-[18px] text-center ${unlocked ? "border-solid border-gray-200 bg-white shadow-[5px_6px_0_#bfdbfe]" : ""}`}>
      <span className={`grid h-14 w-14 place-items-center rounded-full border-[3px] text-[28px] font-bold ${unlocked ? "border-blue-200 bg-blue-600 text-white" : "border-gray-300 bg-gray-100 text-gray-400"}`} aria-hidden="true">
        {badge.target}
      </span>
      <h3 className="mt-1 mb-0 text-[26px] text-gray-600">{name}</h3>
      <p className="m-0 font-sans text-[13px]">{description}</p>
      {unlocked ? (
        <p className="m-0 font-sans text-[13px] text-blue-600">
          Débloqué le {formatDate(badge.unlockedAt)}
        </p>
      ) : (
        <div className="mt-1.5 flex w-full items-center gap-2 font-sans text-[13px]">
          <progress
            className="h-2 min-w-0 flex-1 overflow-hidden rounded-full accent-blue-600"
            max={badge.target}
            value={badge.current}
            aria-label={`${name} : ${badge.current} sur ${badge.target}`}
          />
          <span aria-hidden="true">
            {badge.current} / {badge.target}
          </span>
        </div>
      )}
    </li>
  );
}
