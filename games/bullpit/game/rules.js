/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.BP = window.BP || {};
BP.RULES = {
 "duel": {
  "headline": "Beat the computer",
  "steps": [
   "You and the computer each get 8 company cards.",
   "Turns alternate. On your turn you pick a stat; on the computer's turn it picks.",
   "The higher number wins, except worst drop, where the smaller fall wins.",
   "Before each reveal, bet 1x, 2x or 3x."
  ],
  "score": "A win pays 100 × your bet, a loss costs 50 × your bet, a tie pays nothing. Win more rounds than the computer to win the game."
 },
 "pair": {
  "headline": "Long one, short the other",
  "steps": [
   "You see two Nasdaq-100 companies and a holding period, from six months to five years.",
   "Go long the one you think did better and short the other, $10,000 on each side.",
   "You make money when your long beats your short, even if both fell.",
   "5 trades."
  ],
  "score": "Your book is your total profit across the 5 trades. The best possible book is shown at the end."
 },
 "ghost": {
  "headline": "Name the chart",
  "steps": [
   "You see an unlabelled price chart. Pins mark the stock's big moments, lines mark market-wide events.",
   "Pick which of the four companies drew it.",
   "Stuck? A hint shows the sector and size, but halves the points.",
   "5 charts."
  ],
  "score": "200 points for a clean call, 100 with the hint."
 },
 "badprint": {
  "headline": "Catch the bad print",
  "steps": [
   "You see four facts about a Nasdaq-100 company.",
   "Three are true. One is a bad print.",
   "Tap the fake. 5 companies."
  ],
  "score": "200 points for each catch, plus a 50-point streak bonus for every catch in a row."
 }
};
