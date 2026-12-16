import { useEffect, useEffectEvent } from "react";
import { badgeName, formatDays } from "../../lib/badges.js";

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
    <div className="fixed right-6 bottom-6 z-10 max-w-[min(360px,calc(100vw-48px))] max-[600px]:right-4 max-[600px]:bottom-4 max-[600px]:max-w-[calc(100vw-32px)]" role="status">
      {reward && (
        <div className="relative animate-reward-in rounded-2xl border border-gray-200 bg-white px-5 py-4 pr-11 font-hand text-[22px] text-gray-500 shadow-[5px_6px_0_#bfdbfe] motion-reduce:animate-none">
          <button
            className="absolute top-1.5 right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 font-sans text-2xl leading-none text-gray-400 shadow-none hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
            type="button"
            onClick={onClose}
            aria-label="Fermer"
          >
            ×
          </button>
          {reward.points > 0 && (
            <p className="m-0 text-4xl leading-[1.1] font-bold text-blue-600">+{reward.points} points</p>
          )}
          {reward.streak > 1 && (
            <p className="m-0">Série de {formatDays(reward.streak)} d'affilée</p>
          )}
          {reward.badges.map((key) => (
            <p className="m-0" key={key}>
              Badge débloqué : <strong className="text-gray-600">{badgeName(key)}</strong>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
