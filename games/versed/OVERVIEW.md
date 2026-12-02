# Versed: overview

**What it is:** the third arcade on the site, for people who know their scriptures and myths. Same pattern as Yearth and Bullpit: short games of about 3 minutes, each ending on the shared end screen (`games/shared/endscreen.js`) with score, personal best and "Copy my result".

**Live prototype (2 Dec 2026):** https://claude.ai/artifact/QB3XRCuR5QD4FB1eJuFGYn (private artifact, published from `game/`). Playable: **Quiz Duel** (was Oracle Duel, simplified after Jack found it confusing) and **Descent**. Revelation, Thunderbolt and The Forgery show as "Coming soon".

**Framing:** a *theology quiz*, not a religions quiz (Jack, 2 Dec). Logo: open book with a lamp flame (`brand/mark.svg`), with no gods or faith-specific symbols. Landing headline: "A theology quiz for people who've read the books".

**Name:** **Versed**, as in "well versed", and a nod to chapter-and-verse citations. Tagline idea: "Scripture, myth and the old gods, in quick rounds."
Alternatives: *Chapter & Verse*, *Oracle*.

## Look
Font: **Montserrat** for everything (site-wide decision, 2 Dec 2026), from Google Fonts like the other arcades. No religious art or photos; use colour, type and simple icons (a lightning bolt, a scale, a horn, a scroll).

## Sections of the site
Two shelves, so living faiths are never filed under "myth":
- **Scripture and living traditions:** Bible (KJV), Torah (JPS 1917), Quran (Pickthall), Hindu (Gita, Vedas, Upanishads), Buddhist (Dhammapada, early sutras).
- **Ancient religions:** Greek, Roman, Norse and Germanic, Celtic, Egyptian, Mesopotamian, Slavic.
Players pick one tradition, a shelf, or "All". Every answer shows its cited passage.

## Games (reworked 2 Dec 2026 after Jack's feedback)
Dropped: Chronicle (order the events), Twin Gods (Greek vs Roman pairs), the plain "which tradition?" bonus, and Pantheon Climb.

| Game | Colour | How it plays | Win / score |
|---|---|---|---|
| **Oracle Duel** | red | You against the computer, the Oracle. Each side holds 5 question cards. **You can always see the backs of the Oracle's cards** (tradition icon and 1-3 difficulty pips), and before the match you're shown its **knowledge scroll**: two traditions it is strong in and two it is weak in (random each match). Turns alternate: play a card at your opponent; a correct answer blocks it, a miss loses HP equal to the card's difficulty. The Oracle "answers" with odds based on its scroll and the difficulty (about 90% easy in a strong area, 20% hard in a weak one), so the skill is aiming hard cards at its blind spots and guessing what it will throw at you. Once per match you can **Scry**: turn over one Oracle card early and see the actual question coming. Stake 1x/2x/3x on each of your attacks, like Bullpit Duel. | Win/lose ("Congratulations!" / "Try again") on the shared end screen |
| **Descent** | deep violet | Push your luck through the underworlds of the ancient religions: Hades, Hel, Duat, Kur, Annwn, Nav. Each level is harder and worth more. After each right answer: **bank** your points or **go deeper**. One wrong answer loses everything unbanked. Halfway down is the **Weighing of the Heart**: if you've made no mistakes, your pot doubles. | Banked points; personal best |
| **Revelation** | gold | A quote appears **one word at a time**. Buzz in whenever you want and pick its source or speaker from four. The fewer words you needed, the more points; a wrong buzz locks you out of that quote. Daily set (same for everyone) with share text like `Versed #12 🟩3 🟩5 🟥 🟩2 🟩8`. | 5 quotes; best is a perfect early buzz |
| **Thunderbolt** | electric blue | 60 seconds of rapid true/false statements: tap before the lightning strikes. The fuse gets shorter as your streak grows, and so does the multiplier. A nod to the thunder gods across traditions (Zeus, Thor, Perun, Indra, Taranis). | Points × streak; personal best |
| **The Forgery** | purple | Four facts about a figure or story; one is made up. Stake 1x/2x/3x before you reveal, like Bullpit. Good for myth-busting (the apple in Genesis, the Book of Veles). | 5 rounds |

**Power-ups** replace the old bonus question: correct streaks occasionally drop a relic (50/50, +5 seconds, skip, or a free Scry in Oracle Duel).

**Deliberately left out:** anything that pits gods, prophets or religions against each other. In Oracle Duel the fight is between two players' knowledge, never between the faiths on the cards.

**What each game draws on:** Thunderbolt uses the `tf` questions plus true/false versions made from multiple-choice ones (the right answer or a wrong option). Revelation needs quote-based questions (`finish`, `who` and quotes in explanations), about 50 so far, so that set should grow first.

## Question bank
`data/questions.json` (and `questions.js`, loaded as `VS.Q`): **206 questions** across 12 traditions.

| Tradition | Qs | | Tradition | Qs |
|---|---|---|---|---|
| Bible | 26 | | Norse & Germanic | 16 |
| Torah | 25 | | Celtic | 10 |
| Quran | 25 | | Egyptian | 10 |
| Greek | 24 | | Hindu | 10 |
| Slavic | 23 | | Mesopotamian | 8 |
| Roman | 21 | | Buddhist | 8 |

Difficulty: 46 easy, 79 medium, 81 hard. Formats: multiple choice, true/false, finish the verse, who said it, odd one out, number, order.

Fields: `id`, `t` tradition, `d` difficulty, `f` format, `q`, `a` answer, `w` wrong options, `x` explanation, `src` citation, `flag` (uncertainty note shown to the player), `check`:
- `ok` (139): the cited words were matched by script against the downloaded public-domain text.
- `manual` (18): checked by hand against an online copy of the named translation (Bellows' Edda, Thompson's Gilgamesh, Arnold's Gita).
- `unchecked` (49): cited, but the source couldn't be downloaded here (Slavic chronicles, Book of the Dead, Rig Veda, Dhammapada, Pali sutras, Ramayana). These are well-known passages, but each needs a quick look against the text before launch.

The 6 new traditions are smaller (8-16 each); grow them to ~25 before launch.
To edit: change `data-tools/bank.py`, then run `data-tools/verify.py` (see `data-tools/README.md`).

## Licensing (free, no payment)
Quotes come only from public-domain translations:
- Bible: King James Version (Crown patent applies only to printing in the UK; the text is free elsewhere and widely used online).
- Torah: JPS 1917. Note: the digital copy used for checking writes "G-d" and "HaShem"; the game shows the 1917 print wording ("God", "the LORD").
- Quran: Pickthall, *The Meaning of the Glorious Koran* (1930): US public domain since 2026, author died 1936. Yusuf Ali 1934 was avoided because its US status is less clear. Muslims regard any translation as an interpretation of the meaning, so the game should say "Pickthall's translation" rather than "the Quran says" in English.
- Greek and Roman: Hesiod and Homeric Hymns (Evelyn-White 1914), Homer (Butler), Apollodorus (Frazer 1921), Ovid (Brookes More 1922), Virgil (T. C. Williams 1910), Livy (Spillan 1853).
- **Caution:** the Perseus Digital Library copies used for checking are CC BY-SA and lightly edited (e.g. Butler's "Telemachus" becomes "Telemakhos"). For quotes shown in the game, copy from an original edition (e.g. Project Gutenberg) or keep the attribution. Quotes in the bank are short and match the originals except for g24's "Epeios" (Butler wrote "Epeus").
- Norse: Poetic Edda, tr. Bellows (1923). Germanic: Tacitus, Germania (Church & Brodribb 1868).
- Celtic: Caesar (McDevitte & Bohn 1869), Pliny (Bostock & Riley 1855), Lucan (Ridley 1896), Tacitus Annals (Church & Brodribb 1876). All written by outsiders, which the questions flag.
- Egyptian: Herodotus (Godley 1920), Book of the Dead (Budge 1895), Plutarch for the Osiris myth (facts only; use King 1889 for any quote, since Babbitt's 1936 Loeb is still in copyright).
- Mesopotamian: Gilgamesh (R. Campbell Thompson 1928, US public domain since 2024), Enuma Elish (L. W. King 1902), Herodotus.
- Hindu: Gita (Edwin Arnold 1885), Rig Veda and Ramayana (Griffith), Upanishads (Max Müller). Buddhist: Dhammapada (Max Müller 1881), Sacred Books of the East sutras (Rhys Davids 1881), Buddhacarita (Cowell 1894).
- Slavic: no scripture exists. Facts come from the Primary Chronicle (Cross 1930), Saxo, Helmold, Thietmar, Procopius (Dewing 1924) and named scholarship. Questions paraphrase rather than quote, and every reconstruction is flagged.
- Imagery: none needed. Use typography, colour and simple geometric icons; no religious art or photos.

## Tone rules for writing more questions
1. Ask about what the text says, never whether it is true or which faith is better.
2. Name translations ("in the KJV", "in Pickthall") where wording matters.
3. No images of prophets; no jokes on sacred names.
4. Hindu and Buddhist texts are living scripture too: same rules as the Bible, Torah and Quran.
5. Flag reconstructions (Slavic gods' roles, Belobog, the "basic myth") and late sources.

## Prototype notes
- Same stack as Yearth/Bullpit: `game/index.html` (layout, CSS, `VS.*` helpers, landing), `game/data.js` (copy of `data/questions.js`), `game/games/duel.js`, `game/games/descent.js`, `game/shared/endscreen.js` (synced copy).
- Quiz Duel (`#quizduel`): 6 questions, you and the computer both answer each one; right = 1/2/3 points by difficulty. You take turns choosing the question from a hand of 3 cards (topic + difficulty shown). The computer's cards and its 2 good / 2 bad topics are visible, and your cards are labelled "the computer is bad/good at this". The computer's odds are 85/62/42% by difficulty, +12 points on good topics and −32 on bad ones, and it picks the card with the best expected points. Most points wins (match mode on the end screen). The earlier HP/stake/Scry version was dropped as too confusing.
- Descent: 10 levels (100 to 1,500 points), 3 lamps. A miss loses the unbanked pot and a lamp, and you retry the level. The Scales (level 5) doubles the pot on a clean run. Level names are neutral (Threshold, Nave, Crypt...).
- Shelf picker (Everything / Scripture / Ancient religions) is remembered in localStorage.
- To republish: edit files in `game/`, refresh `game/data.js` from `data/questions.js`, and publish the folder to the same artifact.

## Next steps
Build a prototype (same stack as Yearth: static HTML/CSS/vanilla JS, `VS.*` helpers, Montserrat), then Revelation, Thunderbolt and The Forgery. Grow the bank, especially the new traditions and quotes for Revelation.
