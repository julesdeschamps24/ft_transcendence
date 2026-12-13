import { BADGES, formatDays, formatRank } from "../../lib/badges.js";
import { formatDate } from "../../lib/messages.js";
import "./ProgressPanel.css";

// Points, rank, streaks and badges: the answer of GET /api/me/progress.
// It only shows them, the page loads them: a profile page can reuse it.
export default function ProgressPanel({ progress }) {
  return (
    <div className="progress-panel">
      <dl className="progress-stats">
        <div>
          <dt>Points</dt>
          <dd>{progress.points}</dd>
        </div>
        <div>
          <dt>Rang</dt>
          <dd>{progress.rank ? formatRank(progress.rank) : "Non classé"}</dd>
        </div>
        <div>
          <dt>Série en cours</dt>
          <dd>{formatDays(progress.currentStreak)}</dd>
        </div>
        <div>
          <dt>Meilleure série</dt>
          <dd>{formatDays(progress.bestStreak)}</dd>
        </div>
      </dl>
      <ul className="badge-list">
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
    <li className={`badge-card${unlocked ? " is-unlocked" : ""}`}>
      <span className="badge-medal" aria-hidden="true">
        {badge.target}
      </span>
      <h3>{name}</h3>
      <p className="badge-description">{description}</p>
      {unlocked ? (
        <p className="badge-status">
          Débloqué le {formatDate(badge.unlockedAt)}
        </p>
      ) : (
        <div className="badge-progress">
          <progress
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
