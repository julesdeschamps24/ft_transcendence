import { useEffect, useEffectEvent } from "react";
import { badgeName, formatDays } from "../../lib/badges.js";
import "./RewardToast.css";

// How long a reward stays on screen
const SHOWN_MS = 6000;

// A notification in the corner of the screen. It closes by itself after a
// few seconds, or with its button; a new reward starts the time again.
// The parent keeps the reward (see rewardFrom in lib/badges.js): onClose()
// sets it back to null.
export default function RewardToast({ reward, onClose }) {
  // Always the latest onClose, without restarting the timer when the
  // parent passes a new function at each render
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!reward) return;
    const timer = setTimeout(close, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [reward]);

  // The region stays in the page: a screen reader reads what appears in it
  return (
    <div className="reward-region" role="status">
      {reward && (
        <div className="reward-toast">
          <button
            className="reward-close"
            type="button"
            onClick={onClose}
            aria-label="Fermer"
          >
            ×
          </button>
          {reward.points > 0 && (
            <p className="reward-points">+{reward.points} points</p>
          )}
          {reward.streak > 1 && (
            <p>Série de {formatDays(reward.streak)} d'affilée</p>
          )}
          {reward.badges.map((key) => (
            <p className="reward-badge" key={key}>
              Badge débloqué : <strong>{badgeName(key)}</strong>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
