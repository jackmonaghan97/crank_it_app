/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.SC = window.SC || {};
SC.RULES = {
 "rewind": {
  "headline": "Guess the year",
  "steps": [
   "You see six real statistics for one country, from a hidden year.",
   "Slide the dial to the year you think they are from (1960 to 2024).",
   "5 rounds. After a round you may get a bonus question about the country.",
   "Daily puzzle: everyone gets the same rounds today. Practice: new rounds every time."
  ],
  "score": "1,000 points for the exact year, 40 fewer for every year you are out. Bonus questions are worth 100."
 },
 "eras": {
  "headline": "Put history in order",
  "steps": [
   "Round 1: three events from one country. Round 2: two events from two countries, which came first?",
   "Round 3: three events from another country. Round 4: two events from two countries. Round 5: three events from three countries.",
   "Tap them in order, from oldest to newest. Then see the right order next to yours, with the years.",
   "After each round you may get a bonus question."
  ],
  "score": "1,000 points for a perfect order, otherwise 300 for every card in the right place. Bonus questions are worth 100."
 },
 "duel": {
  "headline": "Beat the computer",
  "steps": [
   "You and the computer each get 8 country cards.",
   "Every round your card shows five stats: three classics and two odd ones, like coffee or McDonald's per person. Pick one. The computer never picks.",
   "The higher number wins the round, except infant deaths, where lower wins. A stat only shows up when both countries have a figure for it.",
   "The computer's card stays hidden until the reveal, but you can see which continent it is from."
  ],
  "score": "125 points per round won. Win more rounds than the computer to win the game."
 },
 "bullseye": {
  "headline": "Bet on a range",
  "steps": [
   "You see a question about a real number, like a country's population or life expectancy.",
   "Drag the slider to set a range you are sure the answer falls inside.",
   "5 rounds."
  ],
  "score": "Up to 1,000 points a round if the answer is inside your range. The narrower the range, the more you score. A miss scores 0."
 },
 "misprint": {
  "headline": "Spot the misprint",
  "steps": [
   "You see a real country in a real year, like Kenya in 1985, and three facts about it.",
   "Two are true. One is a misprint: a number that is way off, or an event that had not happened yet.",
   "Each number also shows today's figure, so you have a yardstick. Tap the misprint.",
   "5 rounds. Daily puzzle: everyone gets the same rounds today. Practice: new rounds every time."
  ],
  "score": "1,000 points for each misprint you catch. Catches in a row multiply it, up to ×2 at five."
 },
 "impostor": {
  "headline": "Find the fake fact",
  "steps": [
   "You see four facts about one country: numbers, flag, language, driving side or independence.",
   "Three are true. The game made one up.",
   "Tap the fake. You only get one tap. 5 rounds."
  ],
  "score": "1,000 points for each impostor you catch."
 }
};
