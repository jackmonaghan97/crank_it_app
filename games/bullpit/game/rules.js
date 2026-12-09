/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.BP = window.BP || {};
BP.RULES = {
 "duel": {
  "headline": "Beat the computer",
  "steps": [
   "You and the computer each get 8 company cards.",
   "You pick the stat every round. The computer never picks.",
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
  "headline": "Tell the two stocks apart",
  "steps": [
   "One chart, two lines: A and B. Each shows what $1,000 put into a stock became over the same stretch of time.",
   "You get the two companies' names. Tap the one that drew line A; the other drew line B.",
   "Numbered dashed lines mark market-wide events, like the AI boom and the 2025 tariff shock.",
   "In free play, one chart is a famous collapse: a company that went bust since 2007 against one that came through the same years.",
   "5 charts."
  ],
  "score": "100 points for each right call. Right calls in a row multiply your points."
 }
};
