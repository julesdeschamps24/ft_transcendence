import { randomInt } from "node:crypto";

// The drawing themes, shared by the daily challenge (one a day, in this
// order) and the multiplayer games (one drawn at random when they start).
export const THEMES = [
  "Un chat qui dort",
  "Ta ville la nuit",
  "Un robot qui jardine",
  "Le petit-déjeuner idéal",
  "Un monstre gentil",
  "La mer en tempête",
  "Une maison dans un arbre",
  "Un dragon qui a peur",
  "La forêt en automne",
  "Un vaisseau spatial",
  "Un château de sable",
  "Une plante bizarre",
  "Le métro à l'heure de pointe",
  "Un fantôme en vacances",
  "Une tasse de café",
  "Un poisson volant",
  "La montagne sous la neige",
  "Un chien qui fait du skate",
  "Ton dessert préféré",
  "Une carte au trésor",
  "Un phare dans le brouillard",
  "Une ville sous l'eau",
  "Un hibou savant",
  "Le marché du dimanche",
  "Une fusée en carton",
  "Un concert dans la rue",
  "Une baleine dans le ciel",
  "Un jardin japonais",
  "Un vieux vélo",
  "La pluie sur la fenêtre",
  "Un ours qui fait la cuisine",
  "Une île déserte",
  "Une chaussure qui parle",
  "Le soleil qui se couche",
  "Un pingouin à la plage",
  "Une bibliothèque magique",
  "Un mouton dans l'espace",
  "Une cabane sous la pluie",
  "Un renard dans la neige",
  "Ton autoportrait en animal",
];

export function randomTheme() {
  return THEMES[randomInt(THEMES.length)];
}
