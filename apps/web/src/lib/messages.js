// What to tell the user for each error code of the API, in French.
// The API's own messages are in English and meant for developers.
const MESSAGES = {
  VALIDATION_ERROR: "Vérifie les champs du formulaire.",
  UNAUTHENTICATED: "Connecte-toi pour continuer.",
  FILE_TOO_LARGE: "Ce fichier est trop lourd.",
  UNSUPPORTED_FILE_TYPE: "Ce type de fichier n'est pas accepté.",
  TOO_MANY_UPLOADS: "Trop d'envois pour cette heure, réessaie plus tard.",
  NOT_AUTHOR: "Seul l'auteur peut supprimer ce dessin.",
  NOT_ALLOWED: "Tu ne peux pas supprimer ce fichier.",
  BOARD_NOT_FOUND: "Ce salon n'existe pas, ou tu n'en es pas membre.",
  CANNOT_VOTE_FOR_SELF: "Tu ne peux pas voter pour ton dessin.",
  DRAWING_NOT_FOUND: "Ce dessin n'existe plus.",
  FILE_NOT_FOUND: "Ce fichier n'existe plus.",
  ALREADY_ENTERED: "Tu as déjà participé au défi d'aujourd'hui.",
  CHALLENGE_CLOSED:
    "Ce défi est terminé. Recharge la page pour voir celui d'aujourd'hui.",
  DRAWING_NOT_TODAY: "Ce dessin n'a pas été publié aujourd'hui.",
};

// The message for an API answer. A 413 can come from Nginx itself, without
// a JSON body.
export function errorMessage({ status, body }) {
  if (body?.error && MESSAGES[body.error]) {
    return MESSAGES[body.error];
  }
  if (status === 413) {
    return MESSAGES.FILE_TOO_LARGE;
  }
  return "Une erreur est survenue, réessaie.";
}

export const NETWORK_ERROR = "Impossible de joindre le serveur.";

// 48213 -> "47 Ko"
export function formatSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} Ko`;
  }
  // One decimal at most: 5 Mo, 3,8 Mo
  const megabytes = Number((bytes / (1024 * 1024)).toFixed(1));
  return `${String(megabytes).replace(".", ",")} Mo`;
}

// "2026-11-09T15:30:12.345Z" -> "9 nov. 2026"
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
