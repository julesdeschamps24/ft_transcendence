// The badges' names and descriptions, in French. The API sends only their
// keys; what each one asks for is decided in apps/api/src/badges.js.
export const BADGES = {
  first_drawing: {
    name: "Premier coup de crayon",
    description: "Publier un dessin dans la galerie.",
  },
  drawings_10: {
    name: "Galeriste",
    description: "Publier 10 dessins.",
  },
  first_challenge: {
    name: "Premier défi",
    description: "Participer à un défi du jour.",
  },
  challenges_10: {
    name: "Habitué des défis",
    description: "Participer à 10 défis.",
  },
  streak_3: {
    name: "Trois jours de suite",
    description: "Participer 3 jours d'affilée.",
  },
  streak_7: {
    name: "Une semaine entière",
    description: "Participer 7 jours d'affilée.",
  },
};

// A badge added to the API but not here yet shows its key, not nothing
export function badgeName(key) {
  return BADGES[key]?.name ?? key;
}

// 1 -> "1er", 4 -> "4e"
export function formatRank(rank) {
  return rank === 1 ? "1er" : `${rank}e`;
}

// 1 -> "1 jour", 3 -> "3 jours"
export function formatDays(count) {
  return `${count} jour${count > 1 ? "s" : ""}`;
}

// What RewardToast celebrates after an answer of the API, or null when there
// is nothing: points and streak of a challenge entry, new badges of any action
export function rewardFrom({ points = 0, streak = 0, badges = [] }) {
  if (!points && badges.length === 0) {
    return null;
  }
  return { points, streak, badges };
}
