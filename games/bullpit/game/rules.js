/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.BP = window.BP || {};
BP.RULES = {
 "duel": {
  "headline": "Beat your opponent",
  "steps": [
   "Pick a stat on your company card. Higher number wins (worst drop: smaller wins).",
   "Before each reveal, choose: no bet, or bet double."
  ],
  "score": "No bet: win 100, lose nothing. Bet double: win 200, lose 100."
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
