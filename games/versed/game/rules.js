/* Rules screen text for each mini-game, shown by shared/rules.js before the first question. Keep in step with the game's own rules. */
window.VS = window.VS || {};
VS.RULES = {
 "quizduel": {
  "headline": "Outsmart the computer",
  "steps": [
   "You and the computer play 6 rounds. Every round, you both answer the same question.",
   "You take turns choosing the question from your own hand of 3 cards. Each card shows its topic and difficulty.",
   "The computer's hand and its strong and weak topics are on show. Pick questions it will likely miss."
  ],
  "score": "A right answer scores 1 point (easy), 2 (medium) or 3 (hard). Score more than the computer to win."
 },
 "descent": {
  "headline": "How deep will you go?",
  "steps": [
   "Go down 10 levels, each harder and worth more.",
   "After every right answer, bank your pot to keep it safe, or go deeper to grow it.",
   "A wrong answer loses your unbanked pot and one of your 3 lamps. Lose all 3 and the game ends.",
   "At The Scales (level 5), a clean run so far doubles your pot."
  ],
  "score": "Your score is everything you bank. Reaching the bottom banks what is left in your pot."
 }
};
