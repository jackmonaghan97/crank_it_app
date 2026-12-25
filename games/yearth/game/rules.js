/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.SC = window.SC || {};
SC.RULES = {
 "rewind": {
  "headline": "Guess the year",
  "steps": [
   "Six real stats about one country. Slide to the year they're from."
  ],
  "score": "1,000 for the exact year, 40 less for each year off."
 },
 "eras": {
  "headline": "Put history in order",
  "steps": [
   "Tap the events from oldest to newest."
  ],
  "score": "1,000 for a perfect order."
 },
 "duel": {
  "headline": "Beat your opponent",
  "steps": [
   "Pick a stat on your country card. Higher number wins the round.",
   "Except infant deaths: lower wins.",
   "Before the reveal, choose: no bet, or bet double."
  ],
  "score": "No bet: win 125, lose nothing. Bet double: win 250, lose 100. Win more rounds than your opponent."
 },
 "bullseye": {
  "headline": "Bet on a range",
  "steps": [
   "Drag to set a range you think the answer falls in."
  ],
  "score": "Narrower range, more points. A miss scores 0."
 },
 "jetlap": {
  "headline": "Name every country",
  "steps": [
   "Pick the world (20 minutes) or one continent (10 minutes).",
   "Type country names. Each one lights up on the map and your plane flies there."
  ],
  "score": "100 per country, plus a short flight bonus of up to 100."
 },
 "impostor": {
  "headline": "Find the fake fact",
  "steps": [
   "Four facts about a country. One is made up. Tap it, you get one try.",
   "Then fix it: pick the real fact from the choices."
  ],
  "score": "1,000 for each fake you catch, plus 500 for each one you fix."
 }
};
