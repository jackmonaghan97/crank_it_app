/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.BP = window.BP || {};
BP.RULES = {
 "duel": {
  "headline": "Beat the computer",
  "steps": [
   "Pick a stat on your company card. Higher number wins (worst drop: smaller wins).",
   "Bet 1x, 2x or 3x before each reveal."
  ],
  "score": "Win 100 × your bet, lose 50 × your bet."
 },
 "pair": {
  "headline": "Long one, short the other",
  "steps": [
   "Two companies. Go long on the one you think did better."
  ],
  "score": "You win the gap between them, even if both fell."
 },
 "ghost": {
  "headline": "Tell the two stocks apart",
  "steps": [
   "Two stock lines, two company names. Tap the one that drew line A."
  ],
  "score": "100 for each right call."
 }
};
